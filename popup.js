// 红果短剧 · 自动连播 —— 扩展工具栏弹窗
// 打开弹窗时检查当前标签页：
//   - 如果内容脚本还没加载（例如扩展刚安装 / 更新，页面还没刷新过），直接注入 content.js，无需按 F5；
//   - 之后通过消息向内容脚本读取 / 切换开关状态。
(function () {
  'use strict';

  var SITE_RE = /^https?:\/\/([a-z0-9-]+\.)?hongguoduanju\.com(:\d+)?(\/|$)/i;

  var els = {
    status: document.getElementById('status'),
    title: document.getElementById('statusTitle'),
    desc: document.getElementById('statusDesc'),
    btn: document.getElementById('toggleBtn'),
    hint: document.getElementById('hint'),
    version: document.getElementById('version')
  };

  var tab = null;   // 当前标签页
  var info = null;  // 从内容脚本读到的状态：{ enabled, player }

  try {
    els.version.textContent = chrome.runtime.getManifest().version;
  } catch (e) { /* 忽略 */ }

  function isSiteUrl(url) {
    return SITE_RE.test(url || '');
  }

  function setStatus(state, title, desc) {
    els.status.setAttribute('data-state', state);
    els.title.textContent = title;
    els.desc.textContent = desc || '';
  }

  function setButton(label, action, disabled) {
    els.btn.textContent = label;
    els.btn.setAttribute('data-action', action);
    els.btn.disabled = !!disabled;
  }

  function render() {
    if (!tab) {
      setStatus('error', '无法读取当前标签页', '请切换到红果短剧的播放页后再试。');
      setButton('开启自动连播', 'on', true);
      return;
    }

    if (!isSiteUrl(tab.url)) {
      setStatus('unsupported', '当前页面不是红果短剧', '请先打开红果短剧网页版的播放页，再点这里开启。');
      setButton('开启自动连播', 'on', true);
      els.hint.textContent = '打开 hongguoduanju.com 的播放页后，点扩展图标即可一键开启。';
      return;
    }

    if (!info) {
      setStatus('error', '当前页面无法启用', '请刷新一次红果短剧页面，或确认扩展已被允许访问该网站。');
      setButton('开启自动连播', 'on', true);
      return;
    }

    els.hint.textContent = '在播放页左下角也可以随时开关；按住胶囊可拖动。';

    if (info.enabled) {
      setStatus('on', '自动连播已开启', info.player
        ? '一集播完会自动切到下一集并继续播放。'
        : '当前不是播放页，打开播放页后生效。');
      setButton('关闭自动连播', 'off', false);
    } else {
      setStatus('off', '自动连播已关闭', info.player
        ? '点击下方按钮开启，本集播完会自动切到下一集。'
        : '点击下方按钮开启；打开播放页后生效。');
      setButton('开启自动连播', 'on', false);
    }
  }

  function getActiveTab() {
    return new Promise(function (resolve) {
      try {
        chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
          if (chrome.runtime.lastError) { resolve(null); return; }
          resolve(tabs && tabs[0] ? tabs[0] : null);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  function send(tabId, msg) {
    return new Promise(function (resolve) {
      try {
        chrome.tabs.sendMessage(tabId, msg, function (resp) {
          if (chrome.runtime.lastError) { resolve(null); return; }
          resolve(resp || null);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  function inject(tabId) {
    return new Promise(function (resolve) {
      try {
        chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['content.js'] }, function () {
          void chrome.runtime.lastError; // 读取并忽略错误（例如页面受限无法注入）
          resolve();
        });
      } catch (e) {
        resolve();
      }
    });
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  // 读取页面状态；内容脚本不在时先注入再读取（免刷新）
  async function ensureState(tabId) {
    var r = await send(tabId, { type: 'hg-get-state' });
    if (r) return r;
    await inject(tabId);
    await sleep(80);
    return await send(tabId, { type: 'hg-get-state' });
  }

  els.btn.addEventListener('click', async function () {
    if (!tab || !info || els.btn.disabled) return;
    var next = !info.enabled;
    els.btn.disabled = true;
    var r = await send(tab.id, { type: 'hg-set-enabled', enabled: next });
    if (!r) {
      // 内容脚本可能刚好失效（例如扩展刚被重新加载），补注入后再试一次
      await inject(tab.id);
      await sleep(80);
      r = await send(tab.id, { type: 'hg-set-enabled', enabled: next });
    }
    if (r) {
      info = { enabled: !!r.enabled, player: !!r.player };
    } else {
      info = null;
    }
    render();
  });

  (async function init() {
    render();
    tab = await getActiveTab();
    if (tab && isSiteUrl(tab.url)) {
      els.title.textContent = '正在启用…';
      info = await ensureState(tab.id);
    }
    render();
  })();
})();
