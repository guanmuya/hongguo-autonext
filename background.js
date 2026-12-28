// 红果短剧 · 自动连播 —— 后台 Service Worker
// 作用：扩展安装、更新或浏览器启动后，把内容脚本补注入到已经打开的红果短剧标签页，
// 这样不用按 F5 刷新页面也能立即使用。
// （content.js 自带防重复加载保护，重复注入不会产生副作用。）

var SITE_PATTERNS = [
  'https://hongguoduanju.com/*',
  'https://*.hongguoduanju.com/*',
  'http://hongguoduanju.com/*'
];

function injectIntoExistingTabs() {
  return chrome.tabs.query({ url: SITE_PATTERNS }).then(function (tabs) {
    return Promise.all((tabs || []).map(function (tab) {
      if (!tab || !tab.id) return null;
      return chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      }).catch(function () { /* 该标签页不可注入（正在加载、已关闭或受限），忽略 */ });
    }));
  }).catch(function () { /* 忽略 */ });
}

chrome.runtime.onInstalled.addListener(function () { injectIntoExistingTabs(); });
chrome.runtime.onStartup.addListener(function () { injectIntoExistingTabs(); });
