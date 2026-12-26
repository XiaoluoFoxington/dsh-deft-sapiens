# 更新记录

版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。与 DSH 的兼容范围由 `package.json` 的 `engines.dsh` 决定，细节见 [README 的「版本兼容」](README.md#版本兼容)。

0.1.x 只存在于 Git 历史中，对应标签从 `v0.2.0` 开始。`0.2.1` 起同时发布到 npm。

## 0.2.2 — 2026-12-26

适配 DSH `0.4.0-alpha.2`；没有功能改动，手令协议不变。

- `engines.dsh` 从 `^0.3.0-rc.1` 调整为 `^0.4.0-alpha.2`：旧范围按 semver 排除运行中的 DSH `0.4.0-alpha.2`，插件管理器以 `incompatible-version` 拒绝安装。新范围接受 `0.4.0-alpha.2` 及 0.4 系列中不低于 alpha.2 的非破坏性更新（含预发布），不再包含 `0.3.x` 与 `0.5.0+`。
- 对照已安装的 DSH `0.4.0-alpha.2` 源码与 `v0.4.0-alpha.1`/`v0.4.0-alpha.2` 升级指南逐项核对：`llm.registerAdapter` 与 `LlmAdapter` 方法集（必需的仍只有 `stream`）、`StreamChunk`/`FinishReason` 输出协议、`GenerateOptions.purpose`（普通对话请求仍然不带它）、`HostConnectionFetch.register` 路由（`requestBody: 'buffered'`）、`conversation.input.dock` 槽位、`slots`/`locale` 与 Client 模块加载器均未变化；无代码适配。
- Host 加载时缺少扩展点的日志不再硬编码 `^0.3.0-rc.1`，改为提示安装满足本插件 `engines.dsh` 声明的 DSH 版本。
- 端到端实机验证待把本版本装入 profile 后补做；此前的实机验证版本为 `0.3.0-rc.4`。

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
