# 阶段 0 基线冻结文档（KA28-UNIFY-FINAL-001）

- **冻结日期**：2026-12-06（+08:00）
- **项目根目录**：`D:\28考研\28考研打卡应用`
- **执行依据**：《五端AI协作总控手册（2026-12-06修订版）》+《OpenCode 最终交接任务书 KA28-UNIFY-FINAL-001》+《ChatGPT 最终审核及强制修正清单》（冲突处以强制修正清单及用户最新决定为准）。
- **本阶段性质**：纯基线核验、工具与护栏建设；**不修改任何业务源码与资产，不安装依赖，不上传 GitHub**。

---

## 1. 本地与远端版本核对

- **远端仓库**：`gkgfhfrhf-crypto/kaoyan28_v2`（分支 `main`）
- **远端最新提交**：`552e4726789f1898331a5b94ee4d72be79551ea3`
  - 提交时间：`2026-12-06T10:03:02Z`
  - 提交信息：`v1.0-cet-6 [Codex]: 支持打分结果复制与导出并增强全站粒子`
  - GitHub Pages 状态：`built`（`552e472678`）
  - 远端文件总数：`518` blobs
- **本地与远端差异（此前 Agent 执行遗留核查）**：
  - 本地未包含 `.git` 目录（保持现状，禁止擅自 `git init`）。
  - 本地文件总数（不含 `.agents/`）：`521`（不含本阶段新增的 `scripts/`、`docs/`、`tests/`）。
  - **已确认 3 个本地修改未同步至远端**（均为完整合法源码，非截断/语法损坏）：
    1. `app/core/modal.js`：本地含 `cetStudy` 听力播放器与练习题/原文切换栏（供 `app/pages/cet.js:105` 调用），远端 `552e472678` 尚未包含该段改动。
    2. `app/core/version.js`：本地 `RELEASE_ID = "1.0-cet-1"`，远端仍为 `"1.0-audit-4"`。
    3. `index.html`：本地 `manifest.json` / `exam-vault-meta.js` / `math-pretty.js` 参数为 `?v=1.0-cet-1`，远端仍为 `?v=1.0-audit-4`。
  - **已确认 3 个孤立本地文件（疑似历史截图脚本路径异常产物）**：
    - `undefined/cet-listening-1440.png`、`undefined/cet-listening-390.png`、`undefined/cet-listening-820.png`（创建于 `2026-12-06 15:41:26`，`audit_inventory.py` 实测全项目零引用，本阶段保留不删除，待用户批准清理）。

---

## 2. 现有上传与回退机制核对

- **增量上传脚本已核实存在**：`C:\Users\35407\.gemini\antigravity\brain\0d6f3cff-b128-4c52-af80-71bd89938cbf\scratch\gh_upload.py`（通过 GitHub Git Data API + `curl.exe --ssl-no-revoke --http1.1` 执行单文件/多文件增量提交，保留未修改远端文件，绝不整库覆盖、绝不强制推送）。
- **回退机制**：因无 `.git`，统一采用项目外文件快照（`D:\28考研\_工程快照\`）+ `scripts/snapshot.py` + `scripts/restore.py`（按 `manifest.json` SHA-256 精确恢复，不误删用户新增记录，不降级 IndexedDB 版本，不清空整个站点数据）。

---

## 3. 测试运行环境核查

| 环境项 | 实测结果 | 备注 |
|---|---|---|
| Python | `Python 3.12.0` 可用 | 可执行只读审计、快照/恢复、SHA-256 及本地静态服务 |
| Node / npm | **未安装 / 不在 PATH**（已排查 `PATH`、`Program Files\nodejs`、`LOCALAPPDATA\Programs\nodejs`、`APPDATA\nvm` 均不存在） | **阶段 0 阻塞项**：未经用户批准未安装。需用户二选一：① 批准安装 Node LTS（≥20）以运行 `node --test`；② 批准改用零依赖浏览器 ESM 测试页（`tests/browser/index.html` + `python -m http.server` + 无头 Edge CDP），且不宣称 Node 测试通过 |
| Microsoft Edge | 已安装（`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`） | 可用于无头浏览器 E2E 与真实 IndexedDB 测试 |
| `.git` | 不存在 | 禁止擅自 `git init` |
| `package.json` | 不存在 | 保持零依赖纯静态 ESM，不引入构建工具 |

---

## 4. 冻结资源统计口径（`scripts/audit_inventory.py` 实测）

### 4.1 全科资源基线（不与单科混计）
- 封存卷库（`__EXAM_VAULT_META__` / `__EXAM_VAULT_SEALED__`）：**180 条**（标准考卷 **119** + 拓展卷库 **61**）
- 自由练习内置独立 844 模拟卷（`assets/study/practice-index.json`）：**10 套**（`set-01`..`set-10`，`paper.pdf` + `solution.pdf` 均存在）
- 合计资源与登记记录：**190 条**（180 + 10）
- 有题面资源：**162 条**（152 封存有题面 + 10 独立 844 PDF；内容完整度仍需后续分阶段核查）
- 无题面登记（`real_shell`）：**28 条**（844 信号 20 + 英语 7 + 数学 1）
- 全科实际真题：**40 套**（数学 `real_pdf` 37 + `real_full` 3；对应 40 份 `sol-1987.pdf`..`sol-2026.pdf` 与 111 张 `math_1987..2023` 题面 JPG）
- 全科模拟卷：**94 套**（封存 `mock` 84 + 独立 844 PDF 10）
- 全科章节专项卷：**28 套**（数学 21 + 844 信号 7）
- 排期 `is_exam` 登记：**120 条** = 标准封存 119 + `2026-12-12__cet4_exam` 1 条（非数据丢失）
- 政治：0 条登记（不凭空新增）
- 四级英语临时专区（`assets/study/english/cet/catalog.json`）：**58 条**（独立辅助模块，不计入考研英语二主线统计，`2026-12-12 11:20 +08:00` 自动清理）

### 4.2 西大 844 单科资源基线（严格区分）
- 封存模拟卷：**36 套**（标准 16 + 拓展 20）
- 独立 PDF 模拟卷：**10 套**
- 844 模拟卷合计：**46 套**
- 844 章节专项卷：**7 套**
- 844 实际试卷资源：**53 套**（46 + 7）
- 844 无题面训练计划（`real_shell`）：**20 条**（阶段 3 新增 `canonicalType` 与 `displayTitle` 规范展示，保留原始字段）
- 844 合计登记：**73 条**（53 + 20）
- 844 实际真题：**0 套**

---

## 5. 版本与 PWA 缓存机制核对

各版本字段承担不同职责（不未经核实强行设为相同值）：
- `app/core/version.js`：`APP_VERSION = "1.0"`（应用主版本）、`RELEASE_ID = "1.0-cet-1"`（SW 注册查询参数 `?v=` 与发布标识）、`SAVE_FORMAT_VERSION = "1.0.0"`（存档数据结构格式版本）。
- `app/core/cache-version.js`：`KAOYAN_CACHE_VERSION = "1.0-cet-2"`（驱动 `sw.js` 中 `STATIC_CACHE = "kaoyan28-assets-" + self.KAOYAN_CACHE_VERSION`，用于 PDF/静态资源缓存失效）。
- `sw.js`：`/* sw-release: 1.0-cet-6 */`，`APP_CACHE = "kaoyan28-app-1.0-cet-6"`（驱动 App Shell 更新）；`SHELL` 列表已完整覆盖当前全部 `app/**/*.{js,css}`（实测缺失 0 项），且在 `2026-12-12 11:20 +08:00` 后对 `/assets/study/english/cet/` 返回 `410 Gone`。
- `index.html`：CSS/JS 入口均带独立 `?v=` 查询参数（`1.0-cet-1` / `1.0-cet-5` / `1.0-cet-6` / `1.0-audit-5`）。
- 后续凡新增离线必需模块，均须在对应阶段末同步纳入 `sw.js` `SHELL` 并按职责联动刷新缓存版本。

---

## 6. 修正后的阶段 1–9 依赖顺序与文件白名单

按《ChatGPT 强制修正清单》第六节，在阶段 5 接入统一阅卷中心之前，所有被调用的服务（评分细则、模型配置、成绩写入、答案读取与门禁、请求缓存与任务恢复、公共阅卷弹窗）均前置到位，**杜绝前序阶段调用未实现接口**：

| 阶段 | 核心交付 | 前置依赖 | 允许新增/修改范围（禁改 `assets/**` 与旧 DB 版本） |
|---|---|---|---|
| 阶段 0 | 基线冻结、快照/恢复脚本、架构依赖测试骨架 | 无 | 新增 `scripts/{audit_inventory,snapshot,restore}.py`、`docs/architecture/00-baseline.md`、`tests/arch/dependency.test.mjs`、`tests/fixtures/README.md` |
| 阶段 1 | 纯域评分内核（含强制修正的 8/10 积分题回归、固定分值不可变、T0/T1/T2 数学等价、多选/排序分离、rootCause 仅归因）+ `rubric` 纯域解析/校验 | 阶段 0 | 新增 `app/domain/grading/{types,rubric,scoring,engine,root-cause,merge,legacy}.js`、`app/domain/math/{normalize,equiv}.js`、`tests/domain/*.test.mjs` |
| 阶段 2 | 新 DB（`kaoyan28_grading_v1`、`kaoyan28_paper_images_v1`）、旧 DB 只读/兼容仓储适配、成绩模型与唯一写入口 `score-service`、**前置 `settings-service`**（统一 AI/模型配置，字段级合并，隔离本地敏感项） | 阶段 1 | 新增 `app/adapters/idb/*`、`app/adapters/ls/*`、`app/domain/score/*`、`app/services/{score-service,settings-service}.js`；仅追加导出 `app/core/storage.js` |
| 阶段 3 | 试卷目录（兼容 `paperType`/`paper_type`、844 规范 `canonicalType`/`displayTitle`、保留原字段）、答案读取与显示门禁分离、`answer-service`、`rubric-service` | 阶段 1–2 | 新增 `app/domain/paper/*`、`app/domain/answer/*`、`app/adapters/answer/*`、`app/services/{answer-service,rubric-service}.js`；局部接线 `app/pages/exams.js`、`app/core/data-loader.js` |
| 阶段 4 | 答题图片管线（无摄像头、原图不可覆盖、质量仅提醒）、OCR/PDF/LLM 适配器（唯一结构化 JSON 协议、多模型可替换、不可信数据防护、无 Key/地区受限降级）、**前置公共阅卷弹窗组件** `ui/grading-modal.js` | 阶段 1–3 | 新增 `app/domain/paper-image/*`、`app/adapters/media/*`、`app/adapters/net/llm.js`、`app/domain/grading/{prompts,protocol}.js`、`app/ui/grading-modal.js`；阶段末更新 `sw.js` |
| 阶段 5 | 统一阅卷中心（含请求缓存、任务恢复、限流、API 统计、多次作答与局部重评、四科专项阅卷模式）、全站 6 类入口统一接入 | 阶段 1–4（全部依赖已就绪） | 新增 `app/services/{grading-service,attempt-service}.js`、`app/domain/grading/{session,attempt,report,manual,regrade,cache,queue}.js`；改造 `app/core/auto-grade.js`、`app/pages/{exams,practice,timer}.js`、`app/core/modal.js`、`app/main.js`、`sw.js` |
| 阶段 6 | 独立试卷档案中心、回收站、FS Access 目录授权与 ZIP 归档（含路径穿越/大文件/SHA-256 校验）、浏览器缓存管理、四种删除严格分离 | 阶段 2、5 | 新增 `app/pages/archive.js`、`app/domain/archive/*`、`app/services/{archive-service,storage-service}.js`、`app/adapters/fs/*`、`app/ui/components/*`；更新 `app/main.js`、`index.html`、`app/pages/calendar.js`、`sw.js` |
| 阶段 7 | 成绩单一事实源投影与兼容、独立 `kaoyan28_grading.json` 同步（保留 `kaoyan28_sync.json`、保留本地与远端冲突双方、草稿与确认成绩共存、墓碑防复活）、解除 `core/sync -> pages/notes` 倒置 | 阶段 2、5、6 | 新增 `app/services/sync-service.js`、`app/domain/sync/*`、`app/domain/score/{projection,legacy}.js`；更新 `app/core/{sync,storage}.js`、`app/pages/calendar.js`、`app/main.js`、`sw.js` |
| 阶段 8 | 仅针对真实冲突统一计时单 ticker 与多标签租约（不合并考试/专注/初试倒计时业务语义、不改视觉）、笔记公共服务层（保留各存储语义） | 阶段 2、6 | 新增 `app/domain/timer/*`、`app/services/{timer-service,notes-service}.js`、`app/domain/notes/model.js`；更新 `app/core/{timer,effects,sync}.js`、`app/pages/{timer,today,notes}.js`、`sw.js` |
| 阶段 9 | 全站搜索（含未解锁答案过滤）、设置页统一接线、公共 UI 收口、架构文档与全量回归验收 | 阶段 1–8 | 新增 `app/services/search-service.js`、`app/domain/search/*`、`app/ui/{dialog,toast,pdf-reader}.js`、`docs/architecture/*.md`；收口 `app/main.js`、`sw.js`、`version.js`、`cache-version.js`、`index.html` |

---

## 7. 扫描例外白名单（阶段 0 冻结）

| 扫描规则 | 允许位置 | 既有历史例外与到期阶段 |
|---|---|---|
| `fetch(` | `app/adapters/net/*`、`app/core/data-loader.js`、`sw.js` | `app/core/auto-grade.js`、`app/pages/exams.js`、`app/core/modal.js`、`app/core/sync.js`、`app/core/translate.js`、`app/pages/cet.js`（随阶段 4–9 逐项收口） |
| `indexedDB.open` | `app/adapters/idb/*` | `app/core/storage.js`（到期：阶段 2）、`app/pages/notes.js`（到期：阶段 8） |
| `core/* -> pages/*` | 禁止 | `app/core/sync.js -> ../pages/notes.js`（到期：阶段 7） |
| `auto-grade.js <-> modal.js` | 禁止循环依赖 | 既有循环依赖（到期：阶段 5） |
| `domain/*` DOM/IO 依赖 | 零容忍（无例外） | 无 |
