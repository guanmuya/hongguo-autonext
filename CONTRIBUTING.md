# 参与贡献（Contributing）

感谢你愿意改进“红果短剧 · 自动连播”！欢迎提交 Issue 和 Pull Request。

## 提交 Issue

- **Bug 反馈**：请使用 Bug 反馈模板，说明使用的浏览器与版本、复现步骤、实际现象和预期现象，并尽量附上播放页截图（尤其是页面底部播放器控制栏和页面顶部的提示）。
- **功能建议**：请使用功能建议模板，说明使用场景和希望的交互。
- **安全问题**：请勿在公开 Issue 中披露可利用细节，直接通过 GitHub 的 Security advisories 私下联系维护者。

## 提交 Pull Request

1. 先开 Issue 或认领已有 Issue，避免重复劳动。
2. Fork 本仓库并新建分支：`git checkout -b fix/some-bug` 或 `git checkout -b feat/some-feature`。
3. 修改后按下面的清单自测。
4. 提交 Pull Request，说明改动内容、关联的 Issue 以及你的测试环境。

### 代码约定

- 没有构建步骤、没有第三方依赖；扩展本体保持 `manifest.json` + `content.js` + 弹窗/后台脚本 + 图标即可直接加载。
- `content.js`、`popup.js`、`background.js` 统一使用 `var` + `function` 的 ES5 风格；新增代码请保持一致。
- 除现有的 `scripting` 权限与红果短剧站点访问权限（`host_permissions`）外，不要新增浏览器权限，不要引入网络请求、远程脚本、统计或遥测。
- 弹窗与内容脚本之间的消息协议（`hg-get-state`、`hg-set-enabled`）如有改动，请同步修改 `content.js` 与 `popup.js`。
- 注入到页面的 UI 元素统一使用 `hg-an-` 前缀（样式在 `#hg-an-style` 中，带 `!important` 以避免被站点样式覆盖）。
- 不要绕过任何登录、付费、会员或地域限制；本扩展只自动化用户本来就能手动完成的“点击下一集”。
- 如果修改了 `userscript/hongguo-autonext.user.js`，请同步更新 `content.js`（或反过来），保持两边逻辑一致。
- 面向用户的提示文案请使用简体中文，与现有风格保持一致。

### 自测清单

- [ ] `node --check content.js`、`node --check popup.js`、`node --check background.js` 与 `node --check userscript/hongguo-autonext.user.js` 语法检查通过（CI 同样会跑，见 `.github/workflows/ci.yml`）。
- [ ] `manifest.json` 可被 `JSON.parse` 解析，版本号符合语义化版本（改了功能记得升 `version` 并更新 `CHANGELOG.md`）。
- [ ] 在 `chrome://extensions/` 以“加载未打包的扩展程序”加载本目录，无报错。
- [ ] 先打开红果短剧播放页、再在扩展页点刷新（不刷新播放页）：点工具栏的扩展图标，弹窗显示状态，点“开启 / 关闭自动连播”按钮后页面左下角胶囊立即变化。
- [ ] 在非红果短剧页面打开弹窗：按钮为禁用状态，并提示“当前页面不是红果短剧”。
- [ ] 在一集约 1～2 分钟的剧集上从头播到尾：能自动切到下一集并开始播放，顶部出现“已自动播放第 N 集”。
- [ ] 开关胶囊可点击切换、可拖动，刷新后状态与位置保持。
- [ ] 关闭开关后播完不会再自动跳转。
- [ ] 下一集被锁定 / 需要登录 / 需要 App 时有提示且不会反复点击。

## 许可

你提交的贡献将按本仓库的 [MIT License](LICENSE) 授权。
