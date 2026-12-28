# Changelog

本项目的所有重要变更都会记录在此文件中。

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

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

[Unreleased]: https://github.com/guanmuya/hongguo-autonext/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guanmuya/hongguo-autonext/releases/tag/v1.0.0
