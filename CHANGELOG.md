# Changelog

本项目的所有重要变更都会记录在此文件中。

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [1.1.0] - 2026-12-28

### Added

- 工具栏弹窗（`popup.html` / `popup.css` / `popup.js`）：点击浏览器工具栏的扩展图标，即可看到当前页面状态，并用一个大按钮 **开启自动连播 / 关闭自动连播**；在非红果短剧页面会提示并禁用按钮。
- 免刷新生效：弹窗打开时如果当前页面还没有内容脚本，会调用 `chrome.scripting.executeScript` 直接注入 `content.js` 并读取状态。
- 后台 Service Worker（`background.js`）：扩展安装、更新或浏览器启动时，自动把内容脚本补注入到已经打开的红果短剧标签页，不用再按 F5。
- `content.js` 新增与弹窗的消息通信（`hg-get-state`、`hg-set-enabled`）；篡改猴脚本环境里没有 `chrome.runtime`，会自动跳过，核心连播逻辑不变。

### Changed

- `manifest.json`：新增 `action`（工具栏弹窗）与 `background`（Service Worker）；申请最小权限 `scripting` 以及红果短剧站点访问权限（`host_permissions`），用于向已打开的标签页注入脚本。
- README、PRIVACY、CONTRIBUTING 同步更新权限说明与使用方式。

## [1.0.0] - 2026-12-28

首个公开版本。

### Added

- Chrome / Edge 扩展（Manifest V3）：`manifest.json`、`content.js`、16 / 32 / 48 / 128 图标。
- 一集播放结束后自动点击站点自带的“下一集”按钮并继续播放，顶部提示“已自动播放第 N 集”。
- 异常场景识别与提示：下一集需要登录、需要在红果 App 内观看、已是最后一集、找不到按钮、新一集视频未就绪。
- 播放器左下角可拖动的“自动连播 开 / 关”胶囊开关，开关状态与位置保存在 `localStorage`。
- 同逻辑的篡改猴脚本版本：`userscript/hongguo-autonext.user.js`。
- 开源配套文件：README、MIT LICENSE、PRIVACY、CONTRIBUTING、CHANGELOG、`.gitignore`、Issue 模板与 CI 校验。
- 运行截图：`docs/screenshot.jpg`。

[Unreleased]: https://github.com/guanmuya/hongguo-autonext/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/guanmuya/hongguo-autonext/releases/tag/v1.1.0
[1.0.0]: https://github.com/guanmuya/hongguo-autonext/releases/tag/v1.0.0
