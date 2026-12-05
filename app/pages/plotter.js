/* 28考研全周期打卡 (v1.0.0) · 顶栏独立「绘图台」 */
import { ensurePlotterHtml } from "../core/data-loader.js";

export async function renderPlotterPage(host) {
  host.innerHTML = `<div class="card" style="text-align:center;padding:36px">正在加载公式绘图台…</div>`;
  const html = await ensurePlotterHtml();
  host.innerHTML = `<iframe id="v2PlotterFrame" style="width:100%;height:calc(100dvh - 96px);border:1px solid var(--border);border-radius:16px;background:#fff"></iframe>`;
  host.querySelector("#v2PlotterFrame").srcdoc = html;
}
