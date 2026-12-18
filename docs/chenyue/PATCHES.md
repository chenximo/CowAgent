# 相对 upstream 的补丁清单

> 约定：本表为空或极短 = 升级最轻松。  
> 每条补丁须可独立重放；禁止无登记的大面积改核。  
> 同步上游后若冲突，按本表逐条处理。

| ID | 日期 | 路径/范围 | 原因 | 升级时 |
|----|------|-----------|------|--------|
| CY-VIZ-01 | 2026-12-15 | `agent/tools/show_widget/` + `agent/tools/__init__.py` | L2 内嵌可视化工具（片段校验 + `{type:widget}`）；**须挂入 `__all__` 否则模型不可见** | 保留目录与 `__all__` 中的 `ShowWidget` |
| CY-VIZ-02 | 2026-12-15 | `agent/protocol/agent_stream.py` | 识别 widget 结果并 `_emit_event("widget")` | 合并时保留 `elif type==widget` 分支 |
| CY-VIZ-03 | 2026-12-15 | `channel/web/core/channel.py` · `_common.py` | SSE `widget` + `pending_widgets` + done 时写入 `extras.widgets` | 保留 `_persist_pending_widgets` |
| CY-VIZ-04 | 2026-12-15 | `channel/web/static/js/chat/viz-widget.js` · `send.js` · `render.js` · `chat.html` · `css/chat.css` | 气泡内联 iframe 卡 + 历史重放 | 保留脚本引用与 `.viz-widget*` 样式 |
| CY-VIZ-05 | 2026-12-15 | `tests/test_show_widget.py` | 工具校验单测 | 保留 |
| CY-VIZ-06 | 2026-12-16 | `channel/web/static/js/chat/viz-widget.js` · `css/chat.css` | widget 卡 ⋯ 菜单：复制代码 / 查看代码（对照 WorkBuddy 展示详情） | 保留菜单与 `.viz-code-modal*` |
| CY-VIZ-07 | 2026-12-16 | `channel/web/static/css/chat.css` | `.viz-widget-card{max-width:680px}`（卡+图同宽），避免宽气泡放大字号 | 保留 card max-width |
| CY-ID-01 | 2026-12-16 | `agent/prompt/workspace.py` | 工作区增加独立槽 `CONTRACT.md`；默认装入上下文；缺文件则跳过、不崩 | 保留常量、`ensure_workspace` 创建、`load_context_files` 列表中的 CONTRACT |
| CY-ID-02 | 2026-12-16 | `agent/prompt/workspace.py` | 公开 `is_onboarding_incomplete()`；新工作区 RULE/BOOTSTRAP 模板改成分槽 + 防悬置保底 | 保留函数；模板只影响新建文件，已有工作区 RULE/BOOTSTRAP 不会被覆盖 |
| CY-ID-03 | 2026-12-16 | `agent/prompt/builder.py` | 身份未完成时 system 硬插入「入职状态：未完成」，禁止用 MEMORY 假装认识用户 | 保留 `_build_onboarding_status_section`，且调用点在 Memory/Knowledge 段之前 |
| CY-KB-01 | 2026-12-16 | `agent/prompt/builder.py` | 知识段从「必须自动写入」改为「默认克制」；index 仍注入，但标明不是压过当次问题的硬指令 | 保留写入门槛文案；**仓内 knowledge-wiki Skill 尚未改**，升级后仍可能口径冲突 |

产品说明（linda-coze）：

- Visualizer L2：`docs/晨悦超级AI助理/03-架构设计/20261215-Visualizer-L2落地说明.md`
- 身份 / 入职：`docs/晨悦超级AI助理/03-架构设计/20261216-身份分层与入职状态机.md`
- 知识写入：`docs/晨悦超级AI助理/03-架构设计/20261216-知识库双轨-依据库与笔记库.md`（双轨目录尚未落地；本批只改了 prompt 写入门槛）

人话变更与风险复核见 [CHANGELOG.md](./CHANGELOG.md)。

## 非补丁（发行层，不登记为核差分）

- 本地 `config.json`（gitignore）
- `~/cow` 工作区 Skills / 记忆 / 材料（含 `skills/visualizer/`）
- 本文档树 `docs/chenyue/`

## 变更流程

1. 先尝试 Skill / 配置 / 自研 UI 解决  
2. 必须改核 → 开最小 diff → 追加本表一行 → 再提交  
3. `git fetch upstream && git merge upstream/master` 后跑通：Web `9899` 发一条消息 + 一次写文件 + （有 Visualizer 时）讲解题出气泡 widget 且刷新仍在 + 空身份工作区能看到入职未完成横幅
