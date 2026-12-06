/* Front-loaded common grading modal view component (pure UI, zero service imports). */

export function renderGradingModalMarkup({ title = "溯知 · 阅卷研习中心", mode = "standard", maxScore = 100, warnings = [], unresolvedCount = 0 } = {}) {
  const modes = [
    ["fast", "快速阅卷"],
    ["standard", "标准阅卷"],
    ["fine", "精细阅卷"],
    ["manual", "纯人工阅卷"]
  ];
  return `
    <div class="ug-modal" data-ug-mode="${mode}">
      <div class="ug-hd">
        <strong>${title}</strong>
        <span class="badge">满分 ${maxScore} 分</span>
        ${unresolvedCount > 0 ? `<span class="badge warn">待核对 ${unresolvedCount} 项</span>` : ""}
      </div>
      <div class="pill-tabs" role="tablist" aria-label="阅卷模式">
        ${modes.map(([id, label]) => `<button type="button" class="pill-tab ${mode === id ? "is-active" : ""}" data-ug-set-mode="${id}">${label}</button>`).join("")}
      </div>
      ${warnings.length ? `<div class="card-sub" role="status">提醒：${warnings.map(w => w.message).join("；")}</div>` : ""}
      <div class="ug-body" data-ug-slot="body"></div>
    </div>
  `;
}
