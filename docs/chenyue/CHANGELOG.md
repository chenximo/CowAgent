# 晨悦 · CowAgent Fork · CHANGELOG

> **仓**：`chenximo/CowAgent`（fork of `zhayujie/CowAgent`）  
> **本机**：`/Users/linda/Documents/lindalli/CowAgent`  
> **分工**：本文 = **按时间的人话变更记录**（改了什么、为什么、会不会出事、怎么验收）；[PATCHES.md](./PATCHES.md) = **相对 upstream 的补丁索引（升级重放）**。两处都要写。  
> **治理**：[FORK.md](./FORK.md)

## 记录约定

每次**改核代码**必须：

1. 追加本文一条（日期 + 主题 + 动机 + 改前/改后 + 文件清单 + 影响面 + 已知风险 + 回滚 + 验收）  
2. 在 [PATCHES.md](./PATCHES.md) 追加可重放的 ID 行  
3. 产品侧说明挂到 `linda-coze/docs/晨悦超级AI助理/`（若有）

**不进本 CHANGELOG 正文当代码补丁**：`config.json`、`~/cow` 工作区 Skill/课包/已改过的 `RULE.md`（可在条目「相关 / 非核」提一句）。

新条目置顶。

---

## 2026-12-18 — 入库复核：本机验证结果与仍开放的风险

本次把 12-15～12-16 已在本机跑过、但尚未提交的核改动整理入库。**这是内核**，所以先写清楚：测过什么、没测什么、哪几处仍可能让行为变差。

### 本机已做

| 项 | 结果 | 说明 |
|----|------|------|
| `tests/test_show_widget.py` | PASS | SVG 680、拒绝整页 HTML / form / `position:fixed`、成功返回 `{type:widget}` |
| `tests/test_onboarding_empty_profile.py` | PASS | 空身份仍保留 BOOTSTRAP；填完名字后核可删 BOOTSTRAP |
| `tests/test_external_content_marking.py` | PASS | 改 `build_agent_system_prompt` 后，外部内容段仍按开关出现 |
| `tests/test_daily_memory_timezone.py` | PASS | 系统提示构建未被时区记忆路径带崩 |
| `tests/test_state_dir.py` · `test_workspace_template_create_race.py` | PASS | 工作区模板创建路径仍可用 |
| `tests/test_web_sse_replay.py` | PASS | Web SSE 重放未被 widget 分支打断 |
| 合计 | **69 passed** | 上述文件一起跑 |
| 烟雾 | PASS | 新工作区会生成 `CONTRACT.md`；未填身份时 prompt 出现「入职状态：未完成」；填完 AGENT/USER 后横幅消失；知识段出现「写入门槛」；工具列表含 `show_widget` |

### 本机没做 / 不能据此宣称没问题

- **没有**跑 Cow 全仓 pytest（上游测试很多，本次只覆盖被改路径附近）。  
- **没有**在微信 / 飞书 / 钉钉等 IM 通道验收 widget（当前只接了 Web SSE）。  
- **没有**跟一次新的 `upstream/master` 合并演练。  
- **没有**用弱模型做「还会不会把整段回答写入 knowledge」的对照实验。写入门槛是 **prompt 约束**，不是工具层硬闸。  
- 官方控制台前端（`channel/web/static`）为气泡内嵌图做了薄补丁；这超出「完全不改官方 UI」的理想，但是 L2 验收面。升级上游时这里最容易冲突。

### 仍开放、可能让人觉得「改核出事了」

1. **知识写入规则尚未四处对齐**  
   系统提示已改成「默认克制」；仓内 `skills/knowledge-wiki/SKILL.md` **仍是旧口径**（对话产生有价值知识就建页）。`~/cow/RULE.md` / `CONTRACT.md` 已手工改过，**不进本仓**。模型会听语气更硬的那条。12-17 本机已经出现过：RULE 旧文「必须自动写入」压过系统提示，整段回答进了知识库。  
   **影响**：改了 `builder.py` 不等于知识库一定变干净。  
   **下一步（未做）**：改仓内 `knowledge-wiki` Skill，或工具层拦截整段入库。

2. **知识库双轨（依据库 A / 笔记库 B）没有落地**  
   `knowledge/index.md` **仍然每轮注入** system。写入变克制，但已经在库里的自写页仍可能带偏后续回答。见 linda-coze `20261216-知识库双轨-依据库与笔记库.md`。

3. **模板只补缺失文件，不覆盖已有工作区**  
   `ensure_workspace` 用 `_create_template_if_missing`。老工作区会**新建** `CONTRACT.md`（若还没有），但**不会**自动改写已有的 `RULE.md` / `BOOTSTRAP.md`。BOOTSTRAP 防悬置保底只对**新建工作区**生效；老工作区若入职未完成，仍靠核侧 `onboarding_incomplete` 横幅。

4. **外发/导出身份文件未带 CONTRACT**  
   `agent/external/assets.py` 的 `_core_files` 仍只打包 `AGENT.md` / `USER.md` / `RULE.md`。对话上下文会加载 CONTRACT；那条导出路径不会。当前产品主路径是 Web 对话，不是这次的阻断项。

5. **widget 刷新后丢失的可能原因**  
   直播靠 SSE `widget` 事件；刷新靠 `done` 时把 `pending_widgets` 写入 `messages.extras.widgets`。写入失败只打 **debug** 日志（`widget persist failed`），前端当轮仍看得到，刷新后卡可能消失。验收必须：**出图 → 刷新页面 → 卡还在**。

6. **非 Web 通道**  
   `agent_stream` 会发出 `widget` 事件，但只有 `channel/web` 消费并落库。IM 通道上模型若调用 `show_widget`，用户可能只看到一句短回执，看不到图。

7. **`show_widget` 校验偏严**  
   只要片段里出现 `<svg`，`viewBox` 就必须以 `0 0 680 ` 开头。模型若画出其它宽度，工具会拒绝，可能退回写 HTML / PNG。这是有意约束，不是崩溃。

8. **官方 Web 静态资源是升级冲突热点**  
   `chat.html` 增脚本引用；`send.js` / `render.js` / `chat.css` 增 widget 挂载。`git merge upstream/master` 后必须人工看这几处，并按 PATCHES 重放。

### 出问题怎么退

- 只回滚某一主题：按 PATCHES 的 ID 反做（先 Web 静态，再 channel，再 `agent_stream`，再工具注册）。  
- 身份/知识 prompt 回滚：恢复 `builder.py` + `workspace.py` 即可；已生成的 `~/cow/CONTRACT.md` 可留着，不加载也无妨（回滚后默认加载列表不再读它）。  
- 不要用「删整个 fork 重克隆」当第一手段。

---

## 2026-12-16 — 身份分层、入职硬状态、知识写入门槛

- **动机**：
  1. 空 `USER`/`AGENT` 时，MEMORY 仍每轮注入，模型会假装「很懂你」。BOOTSTRAP 只是软文案，业务一多就永远后置。  
  2. 讲解节奏、出图规矩被写进 MEMORY 或 RULE，无法按场景审阅。  
  3. 官方默认「有沉淀就自动写入知识库、不要问用户」，讲解稿回灌后，后续轮次被自己的旧答带偏。
- **PATCHES**：`CY-ID-01` … `CY-ID-03`，`CY-KB-01`
- **产品文**：linda-coze  
  `docs/晨悦超级AI助理/03-架构设计/20261216-身份分层与入职状态机.md`  
  `docs/晨悦超级AI助理/03-架构设计/20261216-知识库双轨-依据库与笔记库.md`  
  （双轨文当时写的是原则；**本批只做了写入门槛 + 提示「索引不是硬指令」**，没有做 A/B 分目录，也没有停止注入 index。）

### 改前 → 改后

| 点 | 改前（upstream 行为） | 改后（本 fork） |
|----|----------------------|-----------------|
| 入职未完成 | 只靠 BOOTSTRAP 软引导；空模板文件不注入 | system **额外硬插入**「入职状态：未完成」；禁止用 MEMORY 断言偏好；当次任务优先，末尾最多问一个身份问题 |
| 判定 | `_is_onboarding_done`：AGENT 或 USER 占位句消失 | **判定逻辑未改**；新增公开函数 `is_onboarding_incomplete()` 给 prompt 用 |
| 契约 | 无独立文件；规矩挤在 RULE / MEMORY | 工作区增加 **`CONTRACT.md`**，启动时装入上下文；优先级写在模板里：当次指令 > CONTRACT > MEMORY |
| RULE 模板 | 身份→AGENT，用户→USER，动态→MEMORY；知识「必须自动写入」 | 增加 CONTRACT 槽；MEMORY 不再承载口味偏好；知识默认克制 |
| BOOTSTRAP 模板 | 先答再引导初始化 | **仅新工作区**：增加「第 2 轮仍无身份 → 声明无身份运行 + 只问一个问题」 |
| 知识段 | 「必须写入、不要询问」 | 「默认不写；仅三种情况；禁止整段回答入库；不确定就记当天 memory」 |
| 知识 index | 每轮注入 | **仍每轮注入**；加一句：索引是目录，不要压过用户当次问题 |

### 代码

- `agent/prompt/workspace.py`
  - 常量 `CONTRACT.md`；`ensure_workspace` 缺失则创建契约模板  
  - `load_context_files` 默认加载顺序：`AGENT` → `USER` → **`CONTRACT`** → `RULE` → `MEMORY` → `BOOTSTRAP`  
  - `CONTRACT` 不存在则跳过（与其它文件相同），**不会因为缺文件而启动失败**  
  - `is_onboarding_incomplete()`  
  - RULE / BOOTSTRAP 中英文模板重写（只影响**新创建**的文件）  
  - `_get_contract_template()` 中英文
- `agent/prompt/builder.py`
  - `build_agent_system_prompt`：工具、技能之后，插入 onboarding 硬横幅（在 Memory / Knowledge 之前，避免被后面的记忆段盖过）  
  - `_build_onboarding_status_section`：身份已完成则输出空  
  - `_build_knowledge_section`：自动写入改成写入门槛；中英文都改  
  - 工作区说明里「已自动加载」文件列表补上 `CONTRACT.md`

### 对现网 / 本机工作区意味着什么

- **重启核之后**，所有会话的 system prompt 都会变：未完成入职会看到横幅；知识段不再命令「必须写入」。  
- 已有 `~/cow/CONTRACT.md` 的机器：继续用现文件，不会被模板覆盖。  
- 没有 `CONTRACT.md` 的机器：下次 `ensure_workspace(..., create_templates=True)`（Agent 初始化会走）会补一份模板。  
- 已有 `RULE.md`：**保持原文**。若仍写着「必须自动写入知识库」，会与新系统提示打架——本机已手工改过 `~/cow/RULE.md`，其它环境要自己对一下。  
- `_is_onboarding_done` 仍是「AGENT **或** USER 任一填了名字就算完成」。只填了助手名、用户仍空，横幅也会撤。这是沿用上游判定，不是这次新引入，但硬横幅让这个口径更显眼。  
- **没有**改记忆检索算法，**没有**改 `write`/`edit` 工具，**没有**改数据库 schema。

### 已知风险

- Prompt 变长一点点（横幅 + 契约文件）。一般可忽略。  
- 模型可能过度执行入职：硬横幅写了「先完成当次任务」，但仍可能在简单问答末尾追问称呼。可接受，需观察。  
- 知识门槛是软约束；`knowledge-wiki` Skill 未改（见 12-18 复核第 1 条）。  
- 身份架构文 12-16 曾写「契约优先放 RULE、不强制新文件名」；**实现时改成了独立 `CONTRACT.md`**。以本 CHANGELOG 与代码为准。

### 回滚

恢复 `agent/prompt/builder.py` 与 `agent/prompt/workspace.py` 到本提交之前。已生成的 `CONTRACT.md` 可保留。

### 验收

1. 临时空工作区启动：system 含「入职状态：未完成」；此时不应出现「你偏好…」。  
2. 填好 AGENT 名或 USER 称呼后新开一轮：横幅消失。  
3. 新工作区根目录出现 `CONTRACT.md`。  
4. 让助手讲解一个概念：默认不应把整篇讲稿写入 `knowledge/`（仍可能失败，因 Skill 未改，失败则记一笔，不要当成核崩溃）。  
5. 普通任务（读文件、跑命令、回答问题）与改前一致。

### 非核

- `~/cow/CONTRACT.md`、`~/cow/RULE.md` 的本机手工修订不进 git。  
- 仓内 `skills/knowledge-wiki/SKILL.md` **本次未改**。

---

## 2026-12-16 — Visualizer：卡头菜单 + 680 显示上限

- **动机**：① 对照 WorkBuddy「展示详情」，图卡要能看/复制源码；② 宽聊天气泡把 `width:100%` 的 680 画布放大，字和框显得过大。  
- **PATCHES**：`CY-VIZ-06`、`CY-VIZ-07`  
- **改前 → 改后**：气泡里只有图；宽屏上图被拉满气泡宽 → 卡头 ⋯（复制代码 / 查看代码），整卡 `max-width:680px`。  
- **代码**：`channel/web/static/js/chat/viz-widget.js`（菜单 + 查看代码 modal）；`channel/web/static/css/chat.css`（菜单/modal/卡宽）。  
- **影响面**：只动 Web 控制台静态资源；不改工具协议、不改落库。  
- **风险**：上游若重写 chat 卡头结构，这段 CSS/JS 要重放。modal 挂在 `document.body`，Esc / 点遮罩关闭。  
- **非核**：`~/cow/skills/visualizer` — 节点高度 44/56/72、禁空心大卡、对比图第三行判据（不进本仓）。  
- **验收**：硬刷新 9899 → 出图 → ⋯ 可复制/查看；宽屏下卡宽不超过 680。  
- **回滚**：去掉 ⋯ 与 max-width 即可，L2 内嵌仍在。

---

## 2026-12-15 — Visualizer L2：`show_widget` 对话内嵌

- **动机**：L1（Skill 出图 + 工作区 Preview）只是临时验收。终态要：**图出现在当轮气泡里，刷新后还在**。官方核没有这个工具，也不能只靠「写 HTML 文件再 Preview」。  
- **PATCHES**：`CY-VIZ-01` … `CY-VIZ-05`  
- **产品文**：linda-coze `docs/晨悦超级AI助理/03-架构设计/20261215-Visualizer-L2落地说明.md`

### 改前 → 改后

| 点 | 改前 | 改后 |
|----|------|------|
| 工具 | 无 `show_widget` | 新工具：校验片段 → 返回 `{type:widget, module, code, id}` |
| 流式协议 | 只特殊处理 `file_to_send` 一类结构化结果 | 同样识别 `type==widget`，打日志 `Widget queued`，发事件 `widget` |
| Web SSE | 无 widget 事件 | 直播推 `widget`；当轮缓存在 `SSEStreamState.pending_widgets` |
| 落库 | 无 | 助手消息 `done` 时 `attach_extras_to_last_assistant(..., {widgets})` |
| 前端 | 无 | 气泡内非折叠卡 + `sandbox="allow-scripts"` 的 iframe `srcdoc`；历史从 `extras.widgets` 重挂 |
| 工具可见性 | — | **必须**进入 `agent/tools/__init__.py` 的 `__all__`，否则 ToolManager 不加载，模型看不见 |

### 代码（按数据流）

1. **工具** `agent/tools/show_widget/show_widget.py`（新）+ `__init__.py`  
   - 允许 module：`diagram` / `mockup` / `interactive` / `chart` / `art`  
   - 拒绝：空代码、>400k 字符、整页壳（DOCTYPE/html/head/body）、`<form>`、`position:fixed`  
   - 含 `<svg` 时 viewBox 必须以 `0 0 680 ` 开头  
   - `renders_own_cards=True`：不把 SVG 源码再倒进通用工具折叠块  
   - 模型侧只看到短回执 `widget:{module}:{id前8位}`；完整 code 走事件
2. **注册** `agent/tools/__init__.py`：import `ShowWidget` 且写入 `__all__`
3. **协议** `agent/protocol/agent_stream.py`：在已有 `file_to_send` 分支旁增加 `widget`；**不改** tool loop 其它逻辑
4. **Web 通道** `channel/web/core/_common.py`：`pending_widgets` 列表  
   `channel/web/core/channel.py`：SSE 处理 `widget`；同 id 去重；`done` 后 `_persist_pending_widgets`
5. **Web UI**  
   - `chat.html` 增加 `viz-widget.js`（须在 `render.js` 之前）  
   - `send.js`：直播收到 `widget` 即挂卡  
   - `render.js`：每条助手气泡留 `.viz-widgets` 宿主；历史消息读 `msg.extras.widgets`  
   - `viz-widget.js`：iframe CSP（禁 connect/frame/object；允许 inline script 与若干 CDN）；高度靠 `postMessage` `viz-resize`  
   - `chat.css`：卡片样式（12-16 又加了菜单和 680 上限）
6. **测试** `tests/test_show_widget.py`

### 影响面

- **会变**：Web 9899 讲解题可以出内嵌图；工具列表多一项 `show_widget`。  
- **不应变**：不调用该工具时，普通对话、写文件、`send` 附件、SSE 文本流。  
- **通道**：仅 Web 控制台完整闭环。  
- **安全**：iframe 开了 `allow-scripts`（步进器需要），但 CSP `connect-src 'none'`、无 `allow-same-origin`，降低卡片脚本摸父页面的面。仍不要把不可信第三方 HTML 当 widget 源。  
- **与「少改官方 UI」**：这次改了 `channel/web/static`，属于 L2 所必需的薄渲染，不是把官方控制台改成晨悦产品壳。产品壳仍是 linda-coze `chenyue-cow-shell`。

### 已知风险 / 联调坑（12-15 晚已踩过）

1. 初版 `ShowWidget` 未进 `__all__` → 模型工具列表没有它 → 退回写 HTML/PNG。  
2. 模型曾把「没有 show_widget」写进 `RULE.md` / memory，之后即使用工具已注册仍走 PNG+`send`。  
3. 模型用 `which show_widget` 误判（这是 Agent 工具，不是 shell 命令）。  
4. 验收要看日志 `Widget queued` 或气泡 `.viz-widget-card`，**不是**看有没有 PNG。  
5. widget 落库失败只打 debug，见 12-18 复核第 5 条。  
6. 上游若改 `file_to_send` 附近的结果分发，要保住 `elif type==widget`。

### 回滚

按相反顺序撤：Web 静态 → channel persist/SSE → `agent_stream` 分支 → `__all__` 与工具目录。工作区 visualizer Skill 可留，但没有工具时只能退回 L1。

### 验收

1. 重启 Cow，新开对话。  
2. 问一道需要结构图的讲解题。  
3. 气泡出现内嵌卡，不是下载的 PNG。  
4. 刷新页面，卡还在。  
5. `python -m pytest tests/test_show_widget.py`。  
6. 再发一句普通「你好」，确认无 widget 时聊天正常。

### 非核

- `~/cow/skills/visualizer/SKILL.md` 已切到「先 read module，再 `show_widget`」。Skill 不进 PATCHES；换机器要自己带上工作区技能，否则模型可能不知道何时该调用工具。
