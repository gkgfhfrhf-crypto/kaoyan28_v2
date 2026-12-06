/* 28考研全周期打卡 · 复试电路（初试结束前点击仅弹出锁定提示弹窗，初试结束后自动解锁 18 章刷题） */
import { lsGet, lsSet, RETEST_GATE_KEY, RETEST_STATE_KEY, store } from "../core/storage.js";
import { openModal } from "../core/modal.js";
import { esc } from "../core/utils.js";

const QIU_CHAPTERS = [
  ["1", "电路模型和电路定律", "KCL/KVL、元件伏安、受控源"],
  ["2", "电阻电路的等效变换", "串并联、Y-Δ、电源等效"],
  ["3", "电阻电路的一般分析", "节点/回路/网孔法"],
  ["4", "电路定理", "叠加、戴维南、诺顿、最大功率"],
  ["5", "含运算放大器的电阻电路", "虚短虚断、理想运放"],
  ["6", "储能元件", "电容电感伏安与储能"],
  ["7", "一阶、二阶电路时域分析", "三要素、阶跃/冲激响应"],
  ["8", "相量法", "相量、阻抗导纳"],
  ["9", "正弦稳态电路分析", "功率、谐振、最大功率"],
  ["10", "含耦合电感的电路", "互感、理想变压器"],
  ["11", "电路频率响应", "网络函数、滤波器、谐振曲线"],
  ["12", "三相电路", "星三角、对称/不对称"],
  ["13", "非正弦周期电流电路", "傅里叶分解、有效值"],
  ["14", "线性动态电路的复频域分析", "拉氏变换、s 域等效"],
  ["15", "电路方程的矩阵形式", "关联矩阵、状态方程"],
  ["16", "二端口网络", "Z/Y/H/ABCD 参数"],
  ["17", "非线性电路", "分段线性、小信号"],
  ["18", "均匀传输线", "波过程、特性阻抗"]
];

const OPEN_AT = new Date(2027, 11, 19, 17, 0, 0).getTime();
let retestUi = { status: "all", q: "" };

export function isRetestLocked() {
  const gate = lsGet(RETEST_GATE_KEY, {});
  return !(Boolean(gate.unlocked) || Date.now() >= OPEN_AT);
}

export function openRetestLockedModal() {
  const leftMs = Math.max(0, OPEN_AT - Date.now());
  const daysLeft = Math.max(0, Math.floor(leftMs / 86400000));
  openModal({
    title: "🔒 复试电路 · 初试结束后自动解锁",
    bodyHtml: `
      <div style="text-align:center;padding:8px 6px">
        <div style="width:56px;height:56px;margin:0 auto 12px;border-radius:16px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.38);display:grid;place-items:center;font-size:26px">🔒</div>
        <h3 style="margin:0 0 8px;font-size:16px;color:var(--text-strong)">当前处于初试备考阶段，复试模块已锁定</h3>
        <p class="card-sub" style="line-height:1.7;max-width:440px;margin:0 auto 14px">
          现阶段请把 <strong>100% 精力聚焦在初试四科</strong>（数学二 / 西大 844 信号 / 英语二 / 政治）。初试收官后将自动开放邱关源《电路》18 章三轮打卡与复试 21 套卷。
        </p>
        <div style="padding:12px 16px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border);display:inline-flex;flex-direction:column;gap:4px;min-width:260px">
          <span style="font-size:12px;color:var(--text-muted)">距离自动解锁还剩</span>
          <strong class="tabular" style="font-size:28px;color:var(--brand);line-height:1.15">${daysLeft} 天</strong>
          <span style="font-size:11.5px;color:var(--text-muted)">预计 2027 年 12 月 19 日 17:00 自动开启</span>
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn pri" data-close-modal>知道了，继续初试复习</button>`
  });
}

export function renderRetestPage(host, navigate) {
  if (isRetestLocked()) {
    openRetestLockedModal();
    return;
  }

  const st = lsGet(RETEST_STATE_KEY, { chapters: {} });
  const doneCnt = QIU_CHAPTERS.filter(c => st.chapters["q" + c[0]]).length;

  host.innerHTML = `
    <div class="card tone-indigo">
      <div class="card-hd" style="margin-bottom:10px">
        <div>
          <h2 class="card-title">⚡ 复试电路 · 邱关源 18 章</h2>
          <p class="card-sub">已完成 ${doneCnt} / 18 章 · 支持按完成状态筛选与关键词检索</p>
        </div>
        <span id="retestHitBadge" class="badge ok tabular">${doneCnt} / 18 章</span>
      </div>
      <div class="filter-toolbar">
        <div class="filter-row">
          <span class="filter-lbl">筛选</span>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${retestUi.status === "all" ? "is-active" : ""}" data-rst="all">全部 (18)</button>
            <button type="button" class="pill-tab ${retestUi.status === "todo" ? "is-active" : ""}" data-rst="todo">未完成 (${18 - doneCnt})</button>
            <button type="button" class="pill-tab ${retestUi.status === "done" ? "is-active" : ""}" data-rst="done">已完成 (${doneCnt})</button>
          </div>
          <input id="inpRetestSearch" class="input" style="flex:1;min-width:180px;padding:5px 10px" placeholder="搜索章节名或考点（如 戴维南 / 拉氏 / 二端口）…" value="${esc(retestUi.q)}" />
        </div>
      </div>
      <div id="retestChGrid" class="grid-2"></div>
    </div>
  `;

  const renderGrid = () => {
    const curSt = lsGet(RETEST_STATE_KEY, { chapters: {} });
    const q = retestUi.q.trim().toLowerCase();
    const list = QIU_CHAPTERS.filter(([no, name, desc]) => {
      const done = Boolean(curSt.chapters["q" + no]);
      if (retestUi.status === "todo" && done) return false;
      if (retestUi.status === "done" && !done) return false;
      if (q && !`第${no}章 ${name} ${desc}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const grid = host.querySelector("#retestChGrid");
    if (!grid) return;
    grid.innerHTML = list.length ? list.map(([no, name, desc]) => {
      const checked = Boolean(curSt.chapters["q" + no]);
      return `
        <label class="task-card ${checked ? "is-done" : ""}" style="flex-direction:row;align-items:center;cursor:pointer">
          <input type="checkbox" class="task-check" data-qch="${no}" ${checked ? "checked" : ""} />
          <div>
            <div class="task-title" style="font-size:13.5px">第 ${no} 章 · ${esc(name)}</div>
            <div class="card-sub">${esc(desc)}</div>
          </div>
        </label>
      `;
    }).join("") : `<div style="grid-column:1/-1;text-align:center;padding:28px;color:var(--text-muted)">未找到匹配章节</div>`;
    grid.querySelectorAll("[data-qch]").forEach(ck => ck.addEventListener("change", () => {
      const cur = lsGet(RETEST_STATE_KEY, { chapters: {} });
      cur.chapters["q" + ck.dataset.qch] = ck.checked;
      lsSet(RETEST_STATE_KEY, cur);
      store.emit();
      renderRetestPage(host, navigate);
    }));
  };
  renderGrid();
  host.querySelectorAll("[data-rst]").forEach(b => b.addEventListener("click", () => {
    retestUi.status = b.dataset.rst;
    host.querySelectorAll("[data-rst]").forEach(x => x.classList.toggle("is-active", x.dataset.rst === retestUi.status));
    renderGrid();
  }));
  host.querySelector("#inpRetestSearch").addEventListener("input", e => { retestUi.q = e.target.value; renderGrid(); });
}
