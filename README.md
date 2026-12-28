# 红果短剧 · 自动连播（hongguo-autonext）

一个轻量的 Chrome / Edge 浏览器扩展（Manifest V3）：在 [红果短剧网页版](https://hongguoduanju.com/) 看剧时，一集播完自动切到下一集并继续播放，不用每次手动点“下一集”。

最小权限、零依赖、零网络请求，克隆下来即可加载；安装或更新后**不用刷新页面**即可使用。

> 习惯用篡改猴？仓库里附了逻辑相同的脚本版本：[`userscript/hongguo-autonext.user.js`](userscript/hongguo-autonext.user.js)。

<img src="docs/screenshot.jpg" width="420" alt="播放页左下角的“● 自动连播 开”开关">

## 功能

- **自动连播**：主播放器播放结束后自动点击“下一集”，并确认新一集确实开始加载/播放，顶部提示“已自动播放第 N 集”。
- **该停就停**：下一集需要登录、需要在红果 App 内观看、或已是最后一集时，自动停下并给出明确提示，不会反复点击或误跳到别的剧。
- **可拖动开关**：播放器左下角的“● 自动连播 开 / 关”胶囊，点一下切换，按住可拖到任意位置，开关状态和位置记在浏览器本地。
- **工具栏弹窗**：点浏览器工具栏的扩展图标，弹窗里直接显示当前状态，并有一个大按钮 **开启自动连播 / 关闭自动连播**；即使页面是在安装扩展之前打开的，点一下按钮就会立即注入生效，**不用按 F5**。
- **最小权限**：只申请 `scripting` 权限和红果短剧站点的访问权限（用于向已打开的标签页注入脚本），不加载远程代码，不发送任何网络请求，不收集任何数据。
- **纯原生**：没有构建步骤、没有第三方依赖，只有 `manifest.json` + `content.js` + 弹窗/后台脚本 + 图标。

## 安装

Chrome / Edge 不允许一键安装商店之外的扩展，需要以“未打包扩展”的形式加载：

1. 下载本仓库：`git clone https://github.com/guanmuya/hongguo-autonext.git`，或在 GitHub 页面选择 **Code → Download ZIP** 后解压；也可以直接下载 [Releases](https://github.com/guanmuya/hongguo-autonext/releases) 中附带的扩展压缩包并解压。
2. 地址栏打开 `chrome://extensions/`（Edge 为 `edge://extensions/`）。
3. 打开右上角的 **开发者模式**。
4. 点击 **加载未打包的扩展程序**（Load unpacked），选择本仓库根目录（含 `manifest.json` 的那一层文件夹）。
5. 打开红果短剧的播放页，播放器左下角出现 **“● 自动连播 开”** 即生效。**已经打开的页面不用按 F5**：扩展安装或更新时会自动把脚本注入已打开的红果短剧标签页；也可以点工具栏的扩展图标，在弹窗里点 **开启自动连播**。

**更新**：`git pull` 后，在扩展页点击该扩展卡片上的刷新按钮即可，已打开的红果短剧页面会自动生效，无需刷新。

**卸载**：在扩展页点击“移除”，或在扩展卡片上选择“从 Chrome 中移除”。

### 可选：篡改猴脚本版本

如果已经在用 Tampermonkey，也可以直接安装 [`userscript/hongguo-autonext.user.js`](userscript/hongguo-autonext.user.js)：把文件拖进浏览器窗口，或在篡改猴管理面板中新建脚本、粘贴内容并保存。两种方式装一个即可，不要同时启用。

## 使用

| 操作 | 效果 |
| --- | --- |
| 点工具栏的扩展图标 | 弹出面板显示当前状态，点 **开启自动连播 / 关闭自动连播** 即可切换；对已打开的红果页面同样立即生效，无需刷新 |
| 点一下左下角胶囊 | 切换自动连播 **开 / 关**，顶部提示“自动连播已开启 / 已关闭” |
| 按住胶囊拖动 | 移到任意位置，位置会被记住 |
| 什么都不用做 | 一集播完自动切到下一集并继续播放 |

各种提示的含义：

| 顶部提示 | 含义 |
| --- | --- |
| 已自动播放第 N 集 | 成功切到下一集且视频已开始播放 |
| 自动连播已开启 / 自动连播已关闭 | 切换了开关 |
| 第 N 集需要在红果 App 内观看，自动连播已停止 | 新一集页面只显示“扫码进入 App 端”浮层，没有可播放的视频 |
| 下一集需要登录，自动连播已暂停 | 点击“下一集”后弹出了登录框 |
| 没能切到下一集：可能已是最后一集，或下一集需要登录 / 前往红果 App 观看 | 点击后地址没有变化（常见于未登录试看完前几集之后） |
| 没能切到下一集，自动连播已暂停 | 点击后地址没有变化，也没有识别到特定场景 |
| 没找到“下一集”按钮，自动连播已暂停 | 页面上没有找到下一集按钮（多半是网站改版了） |
| 已切到第 N 集，但视频还没开始播放 | 地址已经变了，但 9 秒内新一集的视频还没就绪 |

## 工作原理

1. 内容脚本在 `document_start` 注入，在 `document` 上以**捕获阶段**监听 `ended`（媒体事件不冒泡，只有捕获阶段能收到）。
2. 收到主播放器（`.xgplayer` / `#pc-mse` 内）的 `ended` 后等待 300 ms，让站点自己的结束状态先渲染，再依次尝试寻找“下一集”按钮并点击：
   `.xgplayer-pc-next` → `.xgplayer-playnext` → 按钮文案 / `img[alt="下一集"]` → 选集列表里的下一集（兜底）。
3. 等待地址变化或登录弹窗出现；地址变化后再确认新一集有可播放的 `<video>`（有 `currentSrc`、可见、`readyState >= 1`、播放器不处于 `xgplayer-ended`）。
4. 如果新页面持续显示“扫码进入 App 端 / 免费观看完整剧集”浮层超过 1.8 秒，则判断该集需要在 App 内观看，停止并提示。
5. 只在 `/player/...` 页面生效；开关与位置保存在站点域名的 `localStorage` 中。
6. **工具栏弹窗**（`popup.js`）打开时读取当前标签页：如果内容脚本还不在（例如页面是在安装扩展之前打开的），就调用 `chrome.scripting.executeScript` 把 `content.js` 注入进去，再通过 `chrome.tabs.sendMessage` 读取 / 切换开关（消息 `hg-get-state`、`hg-set-enabled`）。
7. **后台 Service Worker**（`background.js`）在扩展安装、更新或浏览器启动时，对已经打开的红果短剧标签页做同样的补注入，所以不用按 F5。

代码**不绕过**任何登录、付费、广告或 DRM，只是模拟用户点击站点自己提供的“下一集”按钮，并读取页面上的可见文字判断当前处于什么状态。

## 已知限制

- 未登录时红果只开放前几集试看，后续集数需要登录或在 App 内观看；本扩展不会绕过这些限制，只会在遇到时提示并停下。
- 红果网页版改版（DOM 类名、按钮结构、文案变化）可能导致找不到按钮或识别不到浮层。遇到时请提 [Issue](https://github.com/guanmuya/hongguo-autonext/issues) 并附上页面截图。
- 仅处理单页应用（SPA）内的切集跳转；整页刷新后需要重新点一次播放。
- 仅在 Windows 上的 Chrome（Chromium 内核，Manifest V3）实测过；Edge 理论上通用，Firefox / Safari 未测试。
- 未上架 Chrome 应用商店。

## 隐私

- 不收集、不上传、不存储任何用户数据；没有网络请求、没有统计分析、没有第三方脚本。
- 唯一的持久化数据是浏览器 `localStorage` 里的开关状态与胶囊位置，只保存在你自己的浏览器中。

详见 [PRIVACY.md](PRIVACY.md)。

## 项目结构

```text
.
├── manifest.json                    # 扩展清单（Manifest V3）
├── content.js                       # 内容脚本：自动连播核心 + 开关/提示 UI + 弹窗通信
├── popup.html                       # 工具栏弹窗：状态显示 + 开启/关闭按钮
├── popup.css
├── popup.js
├── background.js                    # Service Worker：安装/更新后补注入已打开的标签页（免刷新）
├── icons/                           # 16 / 32 / 48 / 128 图标
├── userscript/
│   └── hongguo-autonext.user.js     # 同逻辑的篡改猴脚本（可选）
├── docs/
│   └── screenshot.jpg               # 运行截图
├── .github/
│   ├── ISSUE_TEMPLATE/              # Issue 模板
│   └── workflows/ci.yml             # 清单 / 语法校验
├── CHANGELOG.md
├── CONTRIBUTING.md
├── PRIVACY.md
├── LICENSE
└── README.md
```

## 开发与校验

没有构建步骤：修改后在扩展页点击刷新按钮即可（已打开的红果页面会自动重新注入，无需刷新）。本地可以这样检查：

```bash
node --check content.js
node --check popup.js
node --check background.js
node --check userscript/hongguo-autonext.user.js
node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8')); console.log('manifest ok')"
```

推送到 GitHub 后，CI 会自动执行同样的检查，并确认清单里声明的脚本与图标文件都存在。参与贡献请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 免责声明

本项目为个人学习与自用工具，与红果短剧及其关联公司**无关**，未获其授权或认可。所有剧集内容、名称与商标归其各自权利人所有。本项目只自动化“点击下一集”这一动作，不提供、不下载、不分发任何视频内容，也不绕过任何登录、付费、会员或地域限制。请遵守目标网站的服务条款与当地法律法规；因使用本项目产生的一切后果由使用者自行承担。

## 许可证

[MIT](LICENSE) © 2026 GuanMuYa

---

### English

**hongguo-autonext** is a minimal Manifest V3 browser extension that adds auto-continuous playback to the [hongguoduanju.com](https://hongguoduanju.com/) web player: when an episode ends, it clicks the site's own “next episode” control, waits for the next episode to be ready, and notifies you when the next episode requires login or the mobile app. It ships a draggable on/off pill and a toolbar popup with a one-click on/off button; a tiny service worker injects the script into already-open tabs on install/update, so no page refresh is needed. Permission footprint is limited to `scripting` plus host access to hongguoduanju.com; it makes no network requests, collects no data, and has no build step or dependencies. Load it unpacked from `chrome://extensions/` by selecting the repository root. A Tampermonkey version with the same logic is included under `userscript/`. Licensed under MIT.
