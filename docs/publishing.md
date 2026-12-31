# 发布到 DSH 插件市场：调研与操作清单

调研日期：2026-12-31。依据本机安装的 `dsh-market` README 与
[awesome-dsh-plugin 官方贡献指南](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md)。

## 先说结论

**已发布到 npm 和 GitHub，官方插件市场的收录 PR 尚未提交。** 当前状态（2026-12-31）：

- 有真实可运行代码与测试，不是空壳；
- `package.json` 已声明 `dsh.bundle.patch: "./cordis.patch.yml"`，同时有 `cordis.patch.yml`；
- 包内有 `dsh.client` 设置界面，已有 `repository` 之外的常见清单字段（license、exports、icon、engines）。

- npm：`dsh-plugin-freljord-mumble@0.3.0` 已发布；`dist-tags.latest` 为 `0.3.0`，tarball SHA-1 为 `7d8c124ffebf69f9907db29285162915abf53ef4`。npm 页面：<https://www.npmjs.com/package/dsh-plugin-freljord-mumble>。
- GitHub：公开仓库 <https://github.com/achen919/dsh-plugin-freljord-mumble>，`main` 已推送，topics 包含 `dsh-plugin`。
- dsh-market / awesome-dsh-plugin：**尚未提交收录 PR**。仓库需创建满 1 天；创建于 2026-12-31 07:39 UTC 左右，因此北京时间 2027-01-01 15:39 之后才满足这一条。PR 合入前不要写“已被官方插件市场收录”。

发布记录：npm 启用通行密钥 2FA（`auth-and-writes`）后，在真实交互终端执行 `npm publish`，按提示在浏览器完成 Passkey 验证。首次发布时 npm 会先显示 `0.0.0-stage` 占位版本，约 1–2 分钟后 `0.3.0` 成为 `latest`；这是正常的暂存发布流程，不是发布失败。不要使用 `--otp`：新账号没有 TOTP 6 位码。

## 渠道关系

1. **dsh-market（应用内“插件市场”页面）** 是从 `awesome-dsh-plugin/awesome-dsh-plugin` 的目录数据生成展示的；dsh-market 自己的仓库 README 写明“不收条目，去 awesome-dsh-plugin 提 PR”。
2. 所以正式收录入口是：在 `awesome-dsh-plugin` 提交一个新增 YAML 条目的 PR。
3. 投稿清单里的“安装入口”最终仍然指向你的公开仓库/npm 包。第三方市场只负责展示、索引和提供安装入口，不等于替你把代码上传到 npm 或审核安全性。

## 推荐提交的目录条目

把下面内容存为 **`data/plugins/<owner>__<repo>.yml`**（`<owner>__<repo>` 与你最终 GitHub 仓库路径对应），提交一个只新增这个文件的 PR：

```yaml
url: https://github.com/OWNER/REPO
name: OWNER/REPO
category: fun
description:
  en: Slips Freljord-melody nonsense catchphrases into DeepSeek Harness replies or model-visible user messages.
  zh: 给 DeepSeek Harness 的回答和模型可见的用户消息偶尔加一句弗雷尔卓德小调式无厘头口癖。
```

- `category` 用 `fun`（官方允许的分类里有此值）。
- `description.en` 必须是非空单行、以句号结尾；上面已经带句号。描述要准确、不要写夸张营销词。如果英文句子含 `: ` 则用引号包住，本例没有。
- `icon` / `tarball` 是可选字段。icon 只收 GitHub 托管的 PNG/JPG/WebP 位图，不用 SVG，建议正方形 512×512；tarball 只收 GitHub Release 的 `.tgz` HTTPS 地址。
- 不要手改生成的 README；不要往同一个 PR 里塞无关条目（一个 PR 最多新增 3 条）。

## 发布前检查清单

- [x] 把 `dsh-plugin-freljord-mumble` 放进公开 GitHub 仓库。
- [x] 在 `package.json` 加入与仓库一致的 `repository`、`homepage`、`bugs`、`author`。
- [x] 运行 `npm test`（当前 24 项全部通过）和 `npm pack --dry-run`，确认包里有 `lib/client.js` 等运行文件。
- [x] 把最新代码推到 GitHub，给仓库加 GitHub topic：`dsh-plugin`。
- [ ] 仓库创建满 **1 天**后再投稿；这是官方 CI 的硬门槛（不是在我们这边能提前满足的）。
- [x] `npm publish` 发布到 npm；核对 `dist-tags.latest=0.3.0`，实际下载 tarball 并核对 SHA-1。
- [ ] **先在一个干净的 DSH profile 里实测安装**（例如 `dsh plugin --profile <测试profile> add dsh-plugin-freljord-mumble@0.3.0`，本地源则用目录路径）。安装后完全退出 DSH 再打开，确认插件启用、设置区可调、保存后下条消息生效。
- [ ] 全新包发布后若安装到了旧版本/占位版本，显式带版本号安装；pnpm 默认可能暂时忽略发布未满 24 小时的版本，这是官方指南记录的行为。
- [ ] 待仓库创建满 1 天后：Fork `awesome-dsh-plugin/awesome-dsh-plugin`，新增 `data/plugins/achen919__dsh-plugin-freljord-mumble.yml`，提 PR。
- [ ] PR 合并后再对外写“已被 xxx 收录/已上架市场”；dsh-market 的展示由上游目录同步，通常不会比 PR 合并更快。

## 上架后可选增强

- 在仓库根放 `screenshots.json`（1–8 张 GitHub 相对路径的图片），让市场详情页展示截图：
  ```json
  ["assets/settings.png", "assets/reply.png"]
  ```
- 设置区和回答中段口癖最好放真实截图或录屏，最能说明实际用起来什么样。仓库里的 `assets/demo-*.png`、`assets/usage-preview.png` 是排版示意，放出去时记得标明，别把它们说成实机截图。
- 如果仓库根目录不能直接通过 DSH 安装，可打 npm 包或发布 GitHub Release `.tgz` 并在目录 YAML 的 `tarball` 填固定 tag 的 HTTPS 地址。

## 当前不要做的事

- 不要直接向 dsh-market 仓库提“收录我的插件”的 PR：它从 awesome-dsh-plugin 读取目录。
- 不要宣称已经通过官方审核：投稿 PR 合并前没有收录，而且官方也明确说“被列表收录不等于安全审计”。
- 不要把本地 `E:\dshplugin` 路径原样写进公开安装说明；它只适用于你的机器。公开安装应使用 GitHub 或 npm 地址。
