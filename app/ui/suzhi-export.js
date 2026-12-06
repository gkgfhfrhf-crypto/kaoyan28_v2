/* 溯知 · 多格式学业研评报告导出与外部归档回读校验（零外部依赖，离线可用） */
import { esc } from "../core/utils.js";

const SECRET_KEY_RE = /(api[_-]?key|token|secret|password|authorization|bearer)/i;
export const VERDICT_ZH = { met: "符合", partial: "部分得分", not_met: "未得分", uncertain: "待核对" };
export const STATUS_ZH = { draft: "草稿", grading: "批阅中", needs_review: "待核对", confirmed: "已确认", archived: "已归档" };

export function sanitizeForExport(value) {
  if (value == null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(sanitizeForExport);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (SECRET_KEY_RE.test(k)) continue;
    out[k] = sanitizeForExport(v);
  }
  return out;
}

export async function sha256Bytes(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export function buildReportMarkdown(report, opts = {}) {
  const clean = sanitizeForExport(report);
  const statusLabel = clean.confirmed ? "正式已确认成绩" : "未确认草稿报告（不计入正式统计）";
  const lines = [
    `# 溯知 · 学业研评报告`,
    ``,
    `- **试卷/题目**：${clean.title || clean.paperId}`,
    `- **科目**：${clean.subLabel || clean.sub || "通用"}`,
    `- **成绩状态**：${statusLabel}`,
    `- **得分**：${clean.score ?? "待确认"} / ${clean.maxScore ?? "-"}`,
    `- **生成时间**：${clean.createdAt || new Date().toISOString()}`,
    ``,
    `## 一、各评分点得分与扣分依据`,
    `| 步骤/评分点 | 状态 | 得分 | 原始作答证据 |`,
    `|---|---|---|---|`,
    ...(clean.steps || []).map(s => `| ${s.label || s.stepId} | ${VERDICT_ZH[s.verdict] || s.verdict} | ${s.score ?? "?"}/${s.max} | ${String(s.evidence ?? "").replace(/\|/g, "\\|")} |`)
  ];
  if (opts.includeAnalysis !== false && clean.analysis) {
    lines.push("", "## 二、辨误研思与改进建议", `- **错误原因**：${clean.analysis.rootCause || "暂无"}`, `- **参考解法**：${clean.analysis.referenceSolution || "见评分细则"}`, `- **改进建议**：${clean.analysis.advice || "针对薄弱步骤专项复盘"}`);
  }
  if (opts.includeOcrLog !== false && clean.ocrRevisions?.length) {
    lines.push("", "## 三、识别校对修订记录", ...clean.ocrRevisions.map((r, i) => `${i + 1}. [${r.at}] ${r.stepId}: "${r.before}" -> "${r.after}"`));
  }
  if (opts.includeManualLog !== false && clean.manualOverrides?.length) {
    lines.push("", "## 四、人工裁决记录", ...clean.manualOverrides.map((m, i) => `${i + 1}. ${m.itemId}/${m.stepId}: ${m.score} 分 (${m.verdict})`));
  }
  return lines.join("\n");
}

export function buildReportTxt(report, opts = {}) {
  return buildReportMarkdown(report, opts).replace(/[#*`|]/g, "").replace(/\n{3,}/g, "\n\n");
}

export function buildReportJson(report, opts = {}) {
  const clean = sanitizeForExport(report);
  if (opts.includeImages === false) delete clean.images;
  if (opts.includeAnalysis === false) delete clean.analysis;
  if (opts.includeOcrLog === false) delete clean.ocrRevisions;
  if (opts.includeManualLog === false) delete clean.manualOverrides;
  return JSON.stringify(clean, null, 2);
}

export function openReportPrintPdf(report, opts = {}) {
  const clean = sanitizeForExport(report);
  const statusLabel = clean.confirmed ? "正式已确认成绩" : "未确认草稿报告";
  let root = document.getElementById("suzhiPrintRoot");
  if (!root) {
    root = document.createElement("div");
    root.id = "suzhiPrintRoot";
    root.style.display = "none";
    document.body.appendChild(root);
  }
  root.innerHTML = `
    <div style="font-family:'Microsoft YaHei',sans-serif;padding:12mm;color:#111;background:#fff;line-height:1.6">
      <h1 style="margin:0 0 6px;font-size:20px">溯知 · 学业研评报告</h1>
      <div style="font-size:12px;color:#555;margin-bottom:14px">溯其所失，知其所以 · 状态：<strong>${esc(statusLabel)}</strong></div>
      <p><strong>题目/试卷：</strong>${esc(clean.title || clean.paperId)} &nbsp;|&nbsp; <strong>得分：</strong>${esc(String(clean.score ?? "待确认"))} / ${esc(String(clean.maxScore ?? "-"))}</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin:12px 0">
        <thead><tr style="background:#f1f5f9"><th style="border:1px solid #cbd5e1;padding:6px;text-align:left">评分点</th><th style="border:1px solid #cbd5e1;padding:6px">判定</th><th style="border:1px solid #cbd5e1;padding:6px">得分</th><th style="border:1px solid #cbd5e1;padding:6px;text-align:left">原始作答证据</th></tr></thead>
        <tbody>${(clean.steps || []).map(s => `<tr><td style="border:1px solid #cbd5e1;padding:6px">${esc(s.label || s.stepId)}</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:center">${esc(VERDICT_ZH[s.verdict] || s.verdict)}</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:center">${esc(String(s.score ?? "?"))}/${esc(String(s.max))}</td><td style="border:1px solid #cbd5e1;padding:6px;font-family:Consolas,monospace">${esc(String(s.evidence ?? ""))}</td></tr>`).join("")}</tbody>
      </table>
      ${opts.includeImages !== false && clean.images?.length ? `<div style="margin-top:12px"><h3>答卷原图</h3>${clean.images.filter(i => i.dataUrl).map(i => `<img src="${i.dataUrl}" style="max-width:100%;max-height:110mm;margin:6px 0;border:1px solid #ddd" />`).join("")}</div>` : ""}
      ${opts.includeAnalysis !== false && clean.analysis ? `<div style="margin-top:12px"><h3>辨误研思</h3><p>错误原因：${esc(clean.analysis.rootCause || "暂无")}</p><p>改进建议：${esc(clean.analysis.advice || "")}</p></div>` : ""}
    </div>
  `;
  if (typeof window.print === "function") window.print();
  return root.innerHTML;
}

// Standard CRC32 + Uncompressed PKZIP builder (offline, zero dependencies)
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

export function buildZipBlob(files) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const data = f.bytes instanceof Uint8Array ? f.bytes : enc.encode(String(f.text ?? ""));
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, nameBytes.length, true);
    localParts.push(new Uint8Array(lh.buffer), nameBytes, data);

    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, nameBytes.length, true); ch.setUint32(42, offset, true);
    centralParts.push(new Uint8Array(ch.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const cdSize = centralParts.reduce((s, p) => s + p.byteLength, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(8, files.length, true); eocd.setUint16(10, files.length, true);
  eocd.setUint32(12, cdSize, true); eocd.setUint32(16, offset, true);
  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd.buffer)], { type: "application/zip" });
}

export async function writeExternalDirAndVerify(dirHandle, fileEntries) {
  const verifiedHashes = {};
  for (const entry of fileEntries) {
    const bytes = entry.bytes instanceof Uint8Array ? entry.bytes : new TextEncoder().encode(String(entry.text ?? ""));
    const fh = await dirHandle.getFileHandle(entry.name, { create: true });
    const w = await fh.createWritable();
    await w.write(bytes);
    await w.close();
    // Re-read persisted bytes from disk to verify real integrity
    const diskFile = await fh.getFile();
    const diskBuf = await diskFile.arrayBuffer();
    verifiedHashes[entry.name] = await sha256Bytes(new Uint8Array(diskBuf));
  }
  return verifiedHashes;
}
