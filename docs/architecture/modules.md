# 架构模块职责与依赖说明（阶段 0–9 交付汇总）

## 分层依赖规则（由 `tests/arch/dependency.test.mjs` 强制校验）
- `app/domain/**`：纯业务逻辑（零 DOM、零 IO、零框架依赖），涵盖 `grading/`、`math/`、`score/`、`paper/`、`answer/`、`paper-image/`、`archive/`、`sync/`、`timer/`。
- `app/services/**`：用例编排层（依赖 `domain` 与可注入端口），涵盖 `score-service`、`settings-service`、`answer-service`、`rubric-service`、`grading-service`、`attempt-service`、`archive-service`、`sync-service`、`search-service`。
- `app/adapters/**`：基础设施端口实现，涵盖 `idb/{idb-core,grading-db,image-db,vault-repo,freenote-repo}`、`ls/ls-store`、`net/llm`。
- `app/ui/**`：纯展示组件（如 `grading-modal.js`），不直接调用服务层。
- 既有旧业务层（`app/pages/**`、`app/core/**`、`assets/**`）与用户数据保持完整兼容，待用户验收后按需逐步接线与发布。
