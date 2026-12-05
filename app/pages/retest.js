/* 28考研打卡 2.0 · 复试电路（初试结束后解锁刷题 + 锁定期间展示西大085401复试全景备忘） */
import { lsGet, lsSet, RETEST_GATE_KEY, RETEST_STATE_KEY } from "../core/storage.js";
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

export function renderRetestPage(host, navigate) {
  const gate = lsGet(RETEST_GATE_KEY, {});
  const unlocked = Boolean(gate.unlocked) || Date.now() >= OPEN_AT;
  const daysLeft = Math.max(0, Math.round((OPEN_AT - Date.now()) / 86400000));

  if (!unlocked) {
    host.innerHTML = `
      <div class="card retest-lock-hero">
        <div style="font-size:40px;margin-bottom:8px">🔒</div>
        <h2 class="card-title" style="justify-content:center;font-size:17px">复试电路 · 初试结束后自动解锁打卡</h2>
        <p class="card-sub" style="max-width:520px;margin:8px auto 14px">
          距离初试收官还有 <strong class="tabular" style="color:var(--brand)">${daysLeft}</strong> 天（预计 2027 年 12 月 19 日 17:00 自动开启 18 章精刷打卡）。现阶段请把 100% 精力聚焦在初试四科！
        </p>
        <button type="button" class="btn sm pri" id="btnRetestBackToday">📅 回到今日初试打卡</button>
      </div>

      <div class="grid-2">
        <div class="card tone-indigo">
          <div class="card-hd" style="margin-bottom:10px">
            <div>
              <h3 class="card-title">📘 邱关源《电路》核心知识脉络（预览）</h3>
              <p class="card-sub">解锁后将开启逐章勾选与重点标注，此处仅作全局心中有数</p>
            </div>
          </div>
          <div class="retest-blocks">
            <div class="retest-block" style="border-left-color:#3b82f6">
              <strong>模块一 · 直流电阻与电路定理（Ch.1–5）</strong>
              <div class="card-sub">KCL/KVL、节点电压法、戴维南/诺顿等效、最大功率传输、理想运放虚短虚断</div>
            </div>
            <div class="retest-block" style="border-left-color:#14b8a6">
              <strong>模块二 · 动态电路时域与复频域（Ch.6–7、14）</strong>
              <div class="card-sub">一阶三要素法、二阶响应、拉普拉斯变换 s 域等效（与初试 844 信号高度互通！）</div>
            </div>
            <div class="retest-block" style="border-left-color:#f59e0b">
              <strong>模块三 · 正弦稳态、耦合与三相（Ch.8–12）</strong>
              <div class="card-sub">相量法、复功率、串并联谐振、互感去耦与理想变压器、对称三相电路</div>
            </div>
            <div class="retest-block" style="border-left-color:#8b5cf6">
              <strong>模块四 · 二端口与进阶网络（Ch.13、15–18）</strong>
              <div class="card-sub">Z/Y/H/T 二端口参数与互易对称条件、状态方程、非正弦周期有效值</div>
            </div>
          </div>
        </div>

        <div class="card tone-mint">
          <div class="card-hd" style="margin-bottom:10px">
            <div>
              <h3 class="card-title">🗺️ 初试后 60 天复试推进路线</h3>
              <p class="card-sub">西南大学 085401 新一代电子信息技术专硕 · 参考规划</p>
            </div>
          </div>
          <div class="retest-blocks">
            <div class="retest-block" style="border-left-color:#0ea5e9">
              <strong>阶段 1 · 12月下旬 – 1月（初试后轻启）</strong>
              <div class="card-sub">利用 844 信号拉氏变换余温，速通邱关源《电路》核心例题与课后经典题</div>
            </div>
            <div class="retest-block" style="border-left-color:#10b981">
              <strong>阶段 2 · 2月（出分前后集中冲刺）</strong>
              <div class="card-sub">精刷西大复试电路历年真题与计算大题，同步准备英文自我介绍与专业词汇</div>
            </div>
            <div class="retest-block" style="border-left-color:#f97316">
              <strong>阶段 3 · 3月（综合面试模拟）</strong>
              <div class="card-sub">梳理本科课程设计/毕设/电子竞赛项目问答，全真模拟问答节奏</div>
            </div>
          </div>
        </div>
      </div>
    `;
    host.querySelector("#btnRetestBackToday")?.addEventListener("click", () => navigate?.("today"));
    return;
  }

  const st = lsGet(RETEST_STATE_KEY, { chapters: {} });
  const doneCnt = QIU_CHAPTERS.filter(c => st.chapters["q" + c[0]]).length;

  host.innerHTML = `
    <div class="card">
      <div class="card-hd">
        <div>
          <h2 class="card-title">⚡ 复试电路 · 邱关源 18 章</h2>
          <p class="card-sub">已完成 ${doneCnt} / 18 章</p>
        </div>
      </div>
      <div class="grid-2">
        ${QIU_CHAPTERS.map(([no, name, desc]) => {
          const checked = Boolean(st.chapters["q" + no]);
          return `
            <label class="task-card ${checked ? "is-done" : ""}" style="flex-direction:row;align-items:center;cursor:pointer">
              <input type="checkbox" class="task-check" data-qch="${no}" ${checked ? "checked" : ""} />
              <div>
                <div class="task-title" style="font-size:13.5px">第 ${no} 章 · ${esc(name)}</div>
                <div class="card-sub">${esc(desc)}</div>
              </div>
            </label>
          `;
        }).join("")}
      </div>
    </div>
  `;

  host.querySelectorAll("[data-qch]").forEach(ck => ck.addEventListener("change", () => {
    const cur = lsGet(RETEST_STATE_KEY, { chapters: {} });
    cur.chapters["q" + ck.dataset.qch] = ck.checked;
    lsSet(RETEST_STATE_KEY, cur);
    renderRetestPage(host, navigate);
  }));
}
