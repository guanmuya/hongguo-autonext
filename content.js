// 红果短剧 · 自动连播 —— Chrome 扩展内容脚本（与 hongguo-autonext.user.js 逻辑一致）
(function () {
  'use strict';

  if (window.__hgAutoNextLoaded) return;
  window.__hgAutoNextLoaded = true;

  // ---------------------------------------------------------------------------
  // 配置与持久化
  // ---------------------------------------------------------------------------
  var STORE_KEY = 'hg_autonext_v1';
  var state = { enabled: true, x: null, y: null };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    if (saved && typeof saved === 'object') {
      if (typeof saved.enabled === 'boolean') state.enabled = saved.enabled;
      if (typeof saved.x === 'number' && typeof saved.y === 'number') { state.x = saved.x; state.y = saved.y; }
    }
  } catch (e) { /* localStorage 不可用时使用默认值 */ }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) { /* 忽略 */ }
  }

  // ---------------------------------------------------------------------------
  // 小工具
  // ---------------------------------------------------------------------------
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function isVisible(el) {
    if (!el || !el.getClientRects) return false;
    if (!el.getClientRects().length) return false;
    var cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
  }

  // 在页面可见文本里找匹配的文字（用于识别“扫码进入App端”浮层、登录弹窗等）
  function findVisibleText(re) {
    if (!document.body) return null;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      if (n.textContent && re.test(n.textContent)) {
        var el = n.parentElement;
        if (el && isVisible(el)) return el;
      }
    }
    return null;
  }

  // 当前是第几集（从选集的 aria-pressed 按钮 / 面包屑 / 标题里取）
  function getEpNum() {
    var cur = document.querySelector('button[aria-label^="第"][aria-pressed="true"]');
    if (cur) {
      var m = /第\s*(\d+)\s*集/.exec(cur.getAttribute('aria-label') || '');
      if (m) return parseInt(m[1], 10);
    }
    var crumb = document.querySelector('[aria-current="page"][title]');
    if (crumb) {
      var m2 = /第\s*(\d+)\s*集/.exec(crumb.getAttribute('title') || crumb.textContent || '');
      if (m2) return parseInt(m2[1], 10);
    }
    var m3 = /第\s*(\d+)\s*集/.exec(document.title || '');
    return m3 ? parseInt(m3[1], 10) : null;
  }

  function isPlayerPage() {
    return /^\/player\//.test(location.pathname) || !!document.querySelector('#pc-mse, .xgplayer');
  }

  // 播完后站点显示的“扫码进入App端，免费看全集”浮层是否可见
  function qrOverlayVisible() {
    return !!findVisibleText(/扫码进入App端|免费观看完整剧集/);
  }

  // 登录弹窗是否可见
  function loginDialogVisible() {
    var ds = document.querySelectorAll('[role="dialog"]');
    for (var i = 0; i < ds.length; i++) {
      if (isVisible(ds[i]) && /登录|扫码/.test(ds[i].innerText || '')) return true;
    }
    return !!findVisibleText(/登录发现更多精彩内容/);
  }

  // 新一集的视频是否已经就绪（有真实地址、可见、且不是“已播完”状态）
  function hasPlayableVideo() {
    var vids = document.querySelectorAll('video');
    for (var i = 0; i < vids.length; i++) {
      var v = vids[i];
      if (!v.currentSrc) continue;
      if (!isVisible(v) || v.getBoundingClientRect().width < 10) continue;
      var player = v.closest && v.closest('.xgplayer');
      if (player && player.classList.contains('xgplayer-ended')) continue;
      if (v.readyState >= 1) return true;
    }
    return false;
  }

  // 找“下一集”按钮（站点自定义的 pcNextEpisode 插件 → xgplayer 自带 playnext → 文案兜底 → 选集列表兜底）
  function findNextButton() {
    var el = document.querySelector('.xgplayer-pc-next, .xgplayer-playnext');
    if (el) return el;

    var cands = document.querySelectorAll('xg-icon, button, [role="button"], a');
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (!c.closest) continue;
      if (!c.closest('.xgplayer, #pc-mse')) continue;
      if (c.querySelector('img[alt="下一集"]') || /切换至下一集|下一集/.test(c.textContent || '') || /下一集/.test(c.getAttribute('aria-label') || '')) {
        return c;
      }
    }

    // 兜底：点选集列表里当前集的下一集
    var cur = document.querySelector('button[aria-label^="第"][aria-pressed="true"]');
    if (cur && cur.parentElement) {
      var list = Array.prototype.slice.call(cur.parentElement.querySelectorAll('button[aria-label^="第"]'));
      var idx = list.indexOf(cur);
      if (idx >= 0 && list[idx + 1]) return list[idx + 1];
    }
    return null;
  }

  // 轮询直到 pred 返回真值或超时
  function waitUntil(pred, timeout, step) {
    step = step || 150;
    return new Promise(function (resolve) {
      var start = Date.now();
      (function tick() {
        var r = null;
        try { r = pred(); } catch (e) { /* 忽略 */ }
        if (r) return resolve(r);
        if (Date.now() - start >= timeout) return resolve(null);
        setTimeout(tick, step);
      })();
    });
  }

  // ---------------------------------------------------------------------------
  // 界面：浮动开关 + 轻提示
  // ---------------------------------------------------------------------------
  var pill = null;
  var toastEl = null;
  var toastTimer = 0;
  var suppressClick = false;
  var drag = null;

  function injectStyle() {
    if (document.getElementById('hg-an-style')) return;
    var css = [
      '#hg-an-pill{position:fixed!important;z-index:2147483646!important;left:20px;bottom:96px;',
      'display:inline-flex!important;align-items:center!important;gap:6px!important;',
      'margin:0!important;padding:7px 12px!important;border-radius:999px!important;',
      'border:1px solid rgba(255,255,255,.25)!important;background:rgba(20,20,24,.78)!important;color:#fff!important;',
      'font:500 13px/1.2 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif!important;',
      'cursor:pointer!important;user-select:none!important;-webkit-user-select:none!important;touch-action:none!important;',
      'box-shadow:0 6px 18px rgba(0,0,0,.35)!important;backdrop-filter:blur(8px)!important;-webkit-backdrop-filter:blur(8px)!important;',
      'opacity:.92!important;transition:opacity .15s!important;white-space:nowrap!important;',
      'min-width:0!important;width:auto!important;height:auto!important;text-align:left!important;letter-spacing:normal!important;}',
      '#hg-an-pill:hover{opacity:1!important;}',
      '#hg-an-pill.hg-off{background:rgba(20,20,24,.55)!important;color:rgba(255,255,255,.65)!important;}',
      '#hg-an-pill .hg-dot{width:8px;height:8px;border-radius:50%;background:#34d399;box-shadow:0 0 6px rgba(52,211,153,.8);flex:none;}',
      '#hg-an-pill.hg-off .hg-dot{background:#9ca3af;box-shadow:none;}',
      '#hg-an-pill .hg-state{font-weight:700;}',
      '#hg-an-toast{position:fixed!important;z-index:2147483647!important;left:50%!important;top:84px!important;',
      'transform:translateX(-50%) translateY(-8px)!important;pointer-events:none!important;',
      'background:rgba(15,15,18,.88)!important;color:#fff!important;border:1px solid rgba(255,255,255,.16)!important;',
      'padding:9px 16px!important;border-radius:10px!important;',
      'font:500 14px/1.4 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif!important;',
      'box-shadow:0 8px 24px rgba(0,0,0,.4)!important;max-width:80vw!important;white-space:normal!important;text-align:center!important;',
      'visibility:hidden!important;opacity:0!important;transition:opacity .2s ease,transform .2s ease,visibility .2s!important;}',
      '#hg-an-toast.hg-show{visibility:visible!important;opacity:1!important;transform:translateX(-50%) translateY(0)!important;}'
    ].join('');
    var st = document.createElement('style');
    st.id = 'hg-an-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function ensureUI() {
    if (!document.body) return;
    if (!document.getElementById('hg-an-style')) injectStyle();
    if (!pill || !document.documentElement.contains(pill)) {
      pill = document.createElement('button');
      pill.id = 'hg-an-pill';
      pill.type = 'button';
      pill.title = '自动连播开关（按住可拖动）';
      pill.innerHTML = '<span class="hg-dot"></span><span class="hg-label">自动连播</span><span class="hg-state"></span>';
      document.body.appendChild(pill);
      bindPill();
    }
    if (!toastEl || !document.documentElement.contains(toastEl)) {
      toastEl = document.createElement('div');
      toastEl.id = 'hg-an-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    updatePill();
    applyPillPosition();
    updatePillVisibility();
  }

  function updatePill() {
    if (!pill) return;
    var st = pill.querySelector('.hg-state');
    if (st) st.textContent = state.enabled ? '开' : '关';
    pill.classList.toggle('hg-off', !state.enabled);
    pill.setAttribute('aria-pressed', state.enabled ? 'true' : 'false');
  }

  function updatePillVisibility() {
    if (!pill) return;
    pill.style.setProperty('display', isPlayerPage() ? 'inline-flex' : 'none', 'important');
  }

  function applyPillPosition() {
    if (!pill) return;
    if (typeof state.x === 'number' && typeof state.y === 'number') {
      var x = Math.min(Math.max(4, state.x), Math.max(4, window.innerWidth - 70));
      var y = Math.min(Math.max(4, state.y), Math.max(4, window.innerHeight - 30));
      pill.style.setProperty('left', x + 'px', 'important');
      pill.style.setProperty('top', y + 'px', 'important');
      pill.style.setProperty('bottom', 'auto', 'important');
    } else {
      pill.style.removeProperty('left');
      pill.style.removeProperty('top');
      pill.style.removeProperty('bottom');
    }
  }

  function bindPill() {
    pill.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (suppressClick) return;
      state.enabled = !state.enabled;
      saveState();
      updatePill();
      toast(state.enabled ? '自动连播已开启' : '自动连播已关闭', 1500);
    });
    pill.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var r = pill.getBoundingClientRect();
      drag = { id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
      try { pill.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    pill.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 5) return;
      drag.moved = true;
      var x = e.clientX - drag.ox;
      var y = e.clientY - drag.oy;
      pill.style.setProperty('left', Math.max(4, Math.min(x, window.innerWidth - 60)) + 'px', 'important');
      pill.style.setProperty('top', Math.max(4, Math.min(y, window.innerHeight - 30)) + 'px', 'important');
      pill.style.setProperty('bottom', 'auto', 'important');
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      if (d.moved) {
        var r = pill.getBoundingClientRect();
        state.x = Math.round(r.left);
        state.y = Math.round(r.top);
        saveState();
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 0);
      }
    }
    pill.addEventListener('pointerup', endDrag);
    pill.addEventListener('pointercancel', endDrag);
  }

  function toast(msg, ms) {
    ensureUI();
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('hg-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.classList.remove('hg-show');
    }, ms || 3000);
  }

  // ---------------------------------------------------------------------------
  // 自动连播核心
  // ---------------------------------------------------------------------------
  var busy = false;

  // 视频自然播放结束（ended 不冒泡，但在 document 上用捕获阶段可以收到）
  function onEnded(e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO') return;
    if (!state.enabled || busy) return;
    if (!v.closest || !v.closest('.xgplayer, #pc-mse')) return; // 只处理主播放器
    if (!isPlayerPage()) return;

    busy = true;
    var ctx = { url: location.href, ep: getEpNum(), t: Date.now() };
    // 稍等一下，让站点自己的 ended 状态先落地，再点“下一集”
    setTimeout(function () { runNext(ctx); }, 300);
  }

  function clickEl(el) {
    try { el.click(); }
    catch (err) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }
  }

  async function runNext(ctx) {
    try {
      if (!state.enabled) return;
      if (location.href !== ctx.url || Date.now() - ctx.t > 6000) return; // 已经离开或用户已手动操作

      var btn = findNextButton();
      if (!btn) {
        toast('没找到“下一集”按钮，自动连播已暂停', 3500);
        return;
      }
      clickEl(btn);

      // 1) 等待跳转到下一集（或弹出登录框）
      var res = await waitUntil(function () {
        if (location.href !== ctx.url) return 'nav';
        if (loginDialogVisible()) return 'login';
        return null;
      }, 3200);

      if (res === 'login') {
        toast('下一集需要登录，自动连播已暂停', 4000);
        return;
      }
      if (res !== 'nav') {
        if (loginDialogVisible()) { toast('下一集需要登录，自动连播已暂停', 4000); return; }
        if (qrOverlayVisible()) {
          toast('没能切到下一集：可能已是最后一集，或下一集需要登录 / 前往红果 App 观看', 5000);
        } else {
          toast('没能切到下一集，自动连播已暂停', 3500);
        }
        return;
      }

      // 2) 已经在下一集的地址上了，确认新一集能正常播放
      var navUrl = location.href;
      var res2 = await waitNewEpisodeReady(navUrl);
      var epNow = getEpNum();
      var epTxt = epNow ? '第 ' + epNow + ' 集' : '下一集';

      if (!state.enabled) return;
      if (res2 === 'ready') {
        toast('已自动播放' + epTxt, 2500);
      } else if (res2 === 'locked') {
        toast(epTxt + '需要在红果 App 内观看，自动连播已停止', 5000);
      } else if (res2 === 'login') {
        toast('下一集需要登录，自动连播已暂停', 4000);
      } else if (res2 === 'unknown') {
        toast('已切到' + epTxt + '，但视频还没开始播放', 3500);
      }
      // res2 === 'left'：期间又跳到了别的页面（用户手动操作），不打扰
    } finally {
      busy = false;
    }
  }

  // 等新一集的视频就绪；若一直显示“扫码进入App端”浮层则判定为需要 App
  async function waitNewEpisodeReady(navUrl) {
    var start = Date.now();
    var overlaySince = 0;
    while (Date.now() - start < 9000) {
      await sleep(150);
      if (location.href !== navUrl) return 'left';
      if (!state.enabled) return 'disabled';
      if (hasPlayableVideo()) return 'ready';
      if (qrOverlayVisible()) {
        if (!overlaySince) overlaySince = Date.now();
        else if (Date.now() - overlaySince > 1800) return 'locked';
      } else {
        overlaySince = 0;
        if (loginDialogVisible()) return 'login';
      }
    }
    if (!state.enabled) return 'disabled';
    if (qrOverlayVisible()) return 'locked';
    return 'unknown';
  }

  // ---------------------------------------------------------------------------
  // 与扩展弹窗通信（篡改猴脚本环境里没有 chrome.runtime，会自动跳过）
  // ---------------------------------------------------------------------------
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'hg-get-state') {
        sendResponse({ enabled: state.enabled, ep: getEpNum(), player: isPlayerPage() });
      } else if (msg.type === 'hg-set-enabled') {
        state.enabled = !!msg.enabled;
        saveState();
        ensureUI();
        updatePill();
        toast(state.enabled ? '自动连播已开启' : '自动连播已关闭', 1500);
        sendResponse({ enabled: state.enabled, ep: getEpNum(), player: isPlayerPage() });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 启动
  // ---------------------------------------------------------------------------
  document.addEventListener('ended', onEnded, true);

  function boot() {
    ensureUI();
    setInterval(function () {
      ensureUI();
    }, 1000);
    window.addEventListener('resize', function () { applyPillPosition(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
