# AGENTS.md — Deft Sapiens（能工智人）

给在 `C:\Users\XiaoluoFoxington\dsh-deft-sapiens` 工作的 Agent。先读这页，再读 [README.md](README.md)；改协议前读 [docs/PROTOCOL.md](docs/PROTOCOL.md)。

## 首先确认路径

- 规范项目/工作区：`C:\Users\XiaoluoFoxington\dsh-deft-sapiens`，Git 根目录，分支 `main`。
- 旧目录 `C:\Users\XiaoluoFoxington\dsh-fake-agent`（改名时因 DSH 进程文件锁留下的同一提交旧副本）已于 2026-12-20 删除，不再存在，也没有创建 junction。如果新会话的 cwd/workspace 仍指向它，说明该工作区路径已失效，请提醒用户切到规范路径。

## 项目是什么

- DSH `0.4.0-rc.2`–`0.4.x` Web 本地插件；包 `dsh-plugin-deft-sapiens@0.3.1`（MIT，同时发布在 npm）；模型显示名「能工智人」。面板位于右侧边栏。
- 当前 `web` profile 通过软链接安装了本目录，插件行是 `include:deft-sapiens`。运行时代码改动后，通过 `plugin_manager` 的 `set_plugin(enabled: true, target: "include:deft-sapiens")` 重新组合/重载；不要手改 profile 的 `package.json` 或 `cordis.patch.yml`。
- 没有 npm 依赖、没有构建步骤。测试：`node test/run.js`。目前 71 个测试通过。
- 主要文件：`index.js`（Host 适配器与路由）、`lib/protocol.js`（手令解析/校验）、`lib/prompts.js`（提示包）、`lib/bridge.js`（等待/增量状态）、`lib/api.js`（`/api/nengong/*`）、`client.js`（React 面板与样式）。

## 核心不变量

- **手令是网页 AI 唯一的工具协议**：`@@call 工具名` → `字段: 值` / 缩进对象 / `- ` 列表 / `<<END … END` 原样块 → `@@end`。网页模型不写 JSON。第一轮复制完整包，之后默认增量包；完整包永远可复制。
- 回复由 Host bridge 解析与校验。失败时整条拒绝、保持 pending，不执行任何工具；草稿、错误面板和「复制错误给网页 AI」由 Client 负责。
- **原生 DSML 只拦截，不解析、不自动执行**（用户明确选择）。`UNSUPPORTED_TOOL_MARKUP`、`FENCED_DSML` 等错误保留 pending，让用户重试或复制错误给网页 AI。不要擅自添加完整 DSML 解析器或放宽校验；提示里的禁用 DSML/XML/JSON 提醒和增量包最小示例不要删。
- **按普通文本发送是显式逃生口**：只有错误面板的「按普通文本发送」会以 `mode: "plain"` 提交，跳过手令解析、`calls` 恒为空、绝不执行任何工具。不要在普通提交失败时自动回退成纯文本；不要让它变成第二种工具调用通道。
- 不要顺手改这些兼容字符串：provider/model `nengong`、API `/api/nengong/*`、槽位/本地化 namespace `nengong`。已有会话和请求依赖它们。品牌/包名是 Deft Sapiens / `dsh-plugin-deft-sapiens`；Client 模块 id 必须等于包名。
- DSH 侧 `contextWindow = 1,000,000` 只是避免自动压缩和切换阻塞，不代表网页 AI 的真实上下文。辅助模型请求（自动标题、压缩、Timeline 报告等）返回 `UNSUPPORTED_OPTION`，不会打开粘贴面板。
- 不改 profile 文件；安装/重载都用 `plugin_manager`。不要提交 `.tmp/`、demo 文件或临时截图（`.tmp/ux/` 只是本地验证证据，已被 gitignore）。
- 兼容性：`engines.dsh = ^0.4.0-rc.2`。Host 加载时探测 `llm.registerAdapter` / `connection.fetch.register`，Client 加载时探测 `slots` / `locale` / `sidebarRight` / `sidebarRightTabs`；缺少扩展点只记录错误或跳过面板，不要改回 `0.4.0-rc.2` 硬编码，也不要为了兼容去 import DSH 私有模块。

## 验证与已知边界

- 旧版 `0.3.0-rc.4` 完成过端到端实机验证。0.4.0-rc.2 上已实机验证（DSH `0.4.0-rc.2` Web，截图 `.tmp/ux/04-0.4-*.png` 至 `09-settings-panel.png`）：模型选择里出现「能工智人」（Manual 徽标）、侧边栏引导页卡片、标题栏打开按钮、标签页与空状态、发送后首轮完整提示包（21.9 万字符 / 38 工具）与「查看提示内容」展开、停止后回到空状态；0.3.1 验证了面板底部「自动化」设置区两个开关的渲染、默认开启与点击切换；过程中发现并修复了 0.4 要求适配器自带 `imageRequestPricing` / `imageRequestTarget` 的问题。71 个测试通过。
- 尚未单独验证：Plugins 页的图标/详情渲染；真实读屏器操作。
- Git 历史：`ac3dc9e` 初始插件；`3da35bb` DSML 防护与 Deft Sapiens 命名。改完先跑测试，再按需更新 README/PROTOCOL；提交前 `git diff --check`。
