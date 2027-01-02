# 更新记录

版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。与 DSH 的兼容范围由 `package.json` 的 `engines.dsh` 决定，细节见 [README 的「版本兼容」](README.md#版本兼容)。

0.1.x 只存在于 Git 历史中，对应标签从 `v0.2.0` 开始。`0.2.1` 起同时发布到 npm。

## 0.3.1 — 2026-01-03

### 新增

- 侧边栏面板底部新增「自动化」设置区，两项开关放在面板最底部，中英文界面均可见：
  - **自动复制提示词**：新的提示包出现时，自动把该轮的默认提示包复制到剪贴板。
  - **自动展开侧边栏**：新的提示包出现且侧边栏处于隐藏（折叠）状态时，自动打开并展开「能工智人」面板；已经展开时保持原样，不打断当前操作。
- 两个开关按浏览器保存偏好（`localStorage` 的 `nengong:autoCopy` / `nengong:autoExpand`），默认开启，刷新页面与切换会话后依然生效；同一页面内两者与面板行为实时同步。
- 侧边栏标签类型设置 `keepMounted: true`，折叠时面板正文保持挂载，这样隐藏状态下也能自动复制和自动展开。
- 新增测试：底部设置区与两个开关的渲染与默认值、`onAutoOpen` 仅在隐藏时展开、`keepMounted` 保持挂载；并实机验证面板底部设置区与开关交互（截图 `.tmp/ux/09-settings-panel.png`）。

### 变更

- 自动复制只针对新出现的提示包，且同一轮只触发一次；面板挂载后的第一轮不自动写剪贴板，避免重新打开面板时误覆盖用户剪贴板。若浏览器未授予剪贴板权限（如局域网 HTTP 页面），自动复制会静默失败，手动「复制提示包」按钮仍然可用。

## 0.3.0 — 2026-12-31

适配 DSH `0.4.0-rc.2`，面板迁入右侧边栏。

### 新增

- 面板注册为右侧边栏标签页（`sidebarRightTabs` 的 `nengong` 类型，正文经 `sidebar.right.pane.tab`、标题经 `sidebar.right.pane.tab.title`），跟随 DSH 的边栏宽度、停靠、浮窗与折叠。
- 右侧边栏引导页新增「能工智人」卡片；会话标题栏新增打开面板的书签按钮（`conversation.session.header.utilities`），点击即打开并展开边栏。
- 没有等待中的提示包时显示空状态说明，不再是隐藏的空白。
- 新增 `test/sidebar.test.js`：在受限沙箱里实际执行 Client 的 `apply`，断言标签页类型、正文、标题、引导卡片、标题栏按钮的打开动作、本地化字典注册与依赖缺失时的降级。

### 变更

- `engines.dsh` 从 `^0.3.0-rc.1 || ^0.4.0-rc.2` 收敛为 `^0.4.0-rc.2`；不再支持 0.3.x 的 `conversation.input.dock` 位置（旧版本请用 0.2.1）。
- Client 注入列表新增 `sidebarRight` / `sidebarRightTabs`，并在 `dsh.client.inject` 声明 `@deepseek-ai/dsh-client-ui-sidebar-right`。
- 面板 CSS 从「输入区上方卡片」改为铺满侧边栏标签页：`height: 100%`、`container-type: inline-size` 与容器查询，主题变量不变。
- 本地化描述与 README 更新到 0.4 / 右侧边栏。

### 修复

- 按 0.4 的 `ResolvedRetryPolicy` 核对 `providerRetryPolicy()`：退避字段（`initialDelayMs` / `maxDelayMs` / `jitterRatio`）保持平铺，不随 0.4 配置 schema 的 `backoff` 嵌套而改变。
- 补齐 `imageRequestPricing()` / `imageRequestTarget()`：0.4 的 `LlmAdapter` 基类自带这两个默认实现，本插件不继承基类，缺了它们切换模型时会报 `MODEL_SWITCH_COMPACTION_FAILED`（实机复现后修复）。

## 0.2.1 — 2026-12-20

只改分发与授权，没有功能改动。

- 采用 MIT 许可证，新增 `LICENSE`，`package.json` 的 `license` 从 `UNLICENSED` 改为 `MIT`。
- 去掉 `private: true`，`dsh-plugin-deft-sapiens` 发布到 npm，可以直接用 `plugin_manager` 的 `install_bundle` 按包名安装。

## 0.2.0 — 2026-12-20

### 新增

- 回复框增加「粘贴」按钮：安全上下文使用 `navigator.clipboard`，HTTP 局域网页面回退到选中文本 + `execCommand('copy')`，读不到剪贴板时提示手动 `Ctrl+V`。
- 回复框增加「清空 / 撤销清空」：清空会同时清除 `sessionStorage` 里按等待 ID 保存的草稿，撤销后可以恢复。
- 输入框下方增加本地预检：显示手令数量与工具名，提醒手令是否被 Markdown 围栏包住，以及是否出现 DSML/XML 原生标记；超过 20 万字符时跳过预检。
- 错误面板增加「按普通文本发送」：以 `mode: "plain"` 提交，跳过手令解析、`calls` 恒为空、绝不执行任何工具，用于把带原生标记的正文原样发出。
- 新增 [docs/DSML-MODE.md](docs/DSML-MODE.md)，记录原生工具标记的拦截策略、判定边界与格式依据。

### 变更

- `engines.dsh` 从 `^0.3.0-rc.4` 放宽到 `^0.3.0-rc.1`；Host 加载时探测 `llm.registerAdapter` 与 `connection.fetch.register`，Client 加载时探测 `slots` / `locale`，缺少扩展点时只记录错误或跳过面板。
- 补全测试：手令预检、纯文本逃生路径、SSE 与 HTTP 路由、桥接状态机、Client 文案键一致性。

### 修复

- 普通提交失败时不再回退成纯文本，纯文本只作为错误面板里的显式逃生口。

## 0.1.1 — 2026-12-20

- 品牌与包名改为 Deft Sapiens（能工智人）/ `dsh-plugin-deft-sapiens`，模型显示名仍是「能工智人」；provider/model、`/api/nengong/*` 和本地化 namespace 保持 `nengong` 以兼容已有会话。
- DSML 与其他原生工具标记只拦截、不解析、不自动执行：命中时整条回复拒绝、等待保持 pending，由用户重试或把错误复制给网页 AI。
- 提示包加入禁用 DSML/XML/JSON 工具调用的提醒，并内嵌最小 `@@call` 示例；新增 `test/native-markup.test.js`。

## 0.1.0 — 2026-12-20

- 首个版本：`nengong` provider 与「能工智人」模型，手令协议（`@@call … @@end`）的解析与 Schema 类型校验。
- 完整包与增量包两套提示包，历史被压缩或恢复不一致时自动回退到完整包。
- Web 粘贴面板（`conversation.input.dock` 槽位）、SSE 优先与 1 秒轮询回退、等待/取消状态机。
