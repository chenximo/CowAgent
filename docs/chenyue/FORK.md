# 晨悦 · CowAgent Fork 治理

> **仓**：[chenximo/CowAgent](https://github.com/chenximo/CowAgent)（fork）  
> **上游**：[zhayujie/CowAgent](https://github.com/zhayujie/CowAgent)（MIT）  
> **本机**：`/Users/linda/Documents/lindalli/CowAgent`  
> **产品角色**：**超级助手核**（Agent 运行时）。UI 不在本仓大改。

## 1. 分工

| 层 | 放哪 | 升级 |
|----|------|------|
| Agent 核 / 工具 / Skills 加载 / Channel 后端 API | **本 fork** | 跟 `upstream` |
| 自研产品壳（对话 UI、品牌、伴学入口） | **linda-coze** 包 `chenyue-cow-shell` | 独立迭代 |
| 伴学 / 课包 / 自有 Skill 内容 | `~/cow/skills` 或独立技能目录 | 与核版本解耦 |
| 本地密钥与模型配置 | `config.json`（已 gitignore） | 不进仓 |

## 2. Remote

```bash
git remote -v
# origin    → github.com/chenximo/CowAgent.git
# upstream  → github.com/zhayujie/CowAgent.git
```

若本机没有 `upstream`：

```bash
git remote add upstream https://github.com/zhayujie/CowAgent.git
git fetch upstream
```

## 3. 跟上游升级（常规）

```bash
git fetch upstream
git checkout master
git merge upstream/master
# 若有冲突：优先保留上游行为；自有补丁见 PATCHES.md 逐条重放
git push origin master
```

可选演练分支（不直接动 master）：

```bash
git checkout -b sync/upstream-$(date +%Y%m%d) upstream/master
# 把 PATCHES.md 中的补丁 cherry-pick / 重放后再合回 master
```

## 4. 少改核（硬约定）

**允许（发行层，优先）**

- `config.json` / 环境变量（本地）
- 工作区 Skill、课包材料（`~/cow`，不进本仓或只进 `docs/chenyue/skills-samples`）
- 文档：`docs/chenyue/*`

**尽量不改**

- `agent/`、`bridge/`、`models/`、`channel/web/api` 以外的大面积逻辑
- `channel/web/static`、官方控制台前端（**禁止**当产品 UI 大改；Visualizer L2 气泡卡是已登记的薄例外，见 PATCHES `CY-VIZ-04`）

**若必须改代码**

1. 补丁尽量薄、单主题  
2. 写入 [PATCHES.md](./PATCHES.md)（路径 + 原因 + 升级时如何重放）  
3. 同时写入 [CHANGELOG.md](./CHANGELOG.md)（改前/改后、影响面、风险、验收、回滚）  
4. 能向上游 PR 的优先贡献，减少长期差分  

## 5. 自研 UI 如何接核

自研壳只打本核暴露的 HTTP/SSE（默认 `http://127.0.0.1:9899`），例如：

| 能力 | 端点（以当前上游为准，升级后以源码/文档复核） |
|------|-----------------------------------------------|
| 发消息 | `POST /message` |
| 流式过程 | `GET /stream?request_id=` |
| 取消 | `POST /cancel` |
| 工作区 | `/api/workspace/*` |
| 会话 | `/api/sessions*`、`/api/history` |

晨悦 monorepo 壳包：`linda-coze/chenyue-cow-shell`（不依赖 `chenyue-platform` harness）。

## 6. 与晨悦 platform 的关系

- **不**把 Cow 并进 `chenyue-platform`  
- `chenyue-platform/app/harness`、`chenyue-superagent`：**对照存档**，不再追平本核  
- 伴学等产品叙事：Skill 挂本核；账号/教学若需打通，另做薄适配，不改环  

## 7. 部署（已拍板）

- **独立服务**：自有域名 / 端口 / 机器（或独立容器），与 Flow / platform **分进程、分发版**  
- 本地：`python app.py` → 默认 `http://127.0.0.1:9899`（原 Web 控制台即主入口）  
- 公网：`web_host=0.0.0.0` 时务必设 `web_password`；密钥仍只在服务器 `config.json` / 环境变量，不进 git
