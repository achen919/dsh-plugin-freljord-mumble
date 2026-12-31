# 发布到 DSH 插件市场：调研与操作清单

调研日期：2026-12-31。依据本机安装的 `dsh-market` README 与
[awesome-dsh-plugin 官方贡献指南](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md)。

## 先说结论

**可以按官方渠道投稿，但现在还不能说“已上架”。** 这个包已经满足技术方向上的几个硬条件：

- 有真实可运行代码与测试，不是空壳；
- `package.json` 已声明 `dsh.bundle.patch: "./cordis.patch.yml"`，同时有 `cordis.patch.yml`；
- 包内有 `dsh.client` 设置界面，已有 `repository` 之外的常见清单字段（license、exports、icon、engines）。

当前缺口是发布动作本身：**尚未创建公开 GitHub 仓库、没有 npm 发布记录、没有提交收录 PR**。本地 Git 仓库已经初始化并提交，`repository` 已按 GitHub 用户名 `achen919` 和仓库名 `dsh-plugin-freljord-mumble` 配好；接下来只差登录 GitHub 与 npm，然后推送、发布并向上游提 PR。

补充：2026-12-31 查询官方 npm registry 与 npmmirror 时 `dsh-plugin-freljord-mumble` 均返回 404，暂未见同名包；最终能否注册以实际 `npm publish` 时为准。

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

- [ ] 把 `dsh-plugin-freljord-mumble` 放进公开 GitHub 仓库（建议仓库名就叫 `dsh-plugin-freljord-mumble`）。
- [ ] 在 `package.json` 加入与你仓库一致的 `repository`（以及可选 `homepage`/`bugs`/`author`）。npm 发布包的 `repository` 必须指向被收录的仓库，市场才能自动关联 npm 下载量。
- [ ] 运行 `npm test`（当前 24 项全部通过）和 `npm pack --dry-run`，确认包里有 `lib/client.js` 等运行文件。
- [ ] 把最新代码推到 GitHub，给仓库加 GitHub topic：`dsh-plugin`。
- [ ] 仓库创建满 **1 天**后再投稿；这是官方 CI 的硬门槛（不是在我们这边能提前满足的）。
- [ ] 可选但推荐：`npm publish` 发布到 npm。发布后核对 `registry.npmjs.org/dsh-plugin-freljord-mumble` 的 `dist-tags.latest` 等于你发布的版本，并实际下载 `dist.tarball` 确认可用；如果使用国内镜像，等待镜像同步后在干净 profile 里实测。
- [ ] **先在一个干净的 DSH profile 里实测安装**（例如 `dsh plugin --profile <测试profile> add dsh-plugin-freljord-mumble@0.3.0`，本地源则用目录路径）。安装后完全退出 DSH 再打开，确认插件启用、设置区可调、保存后下条消息生效。
- [ ] 全新包发布后若安装到了旧版本/占位版本，显式带版本号安装；pnpm 默认可能暂时忽略发布未满 24 小时的版本，这是官方指南记录的行为。
- [ ] Fork `awesome-dsh-plugin/awesome-dsh-plugin`，新增 `data/plugins/<owner>__<repo>.yml`，提 PR。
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
