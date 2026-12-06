/* Pure paper-image ingest, quality check (warn-only), duplicate & missing-page model (zero DOM/IO).
 * Never calls camera APIs; originals are immutable and never overwritten by derived images. */

export function checkImageQuality(meta = {}) {
  const warnings = [];
  const w = Number(meta.width || 0);
  const h = Number(meta.height || 0);
  if (w > 0 && h > 0 && (w < 600 || h < 600)) {
    warnings.push({ code: "LOW_RESOLUTION", message: `分辨率偏低 (${w}x${h})，可能影响手写识别` });
  }
  if (meta.blurScore != null && Number(meta.blurScore) < 0.3) {
    warnings.push({ code: "BLURRY", message: "画面可能模糊，建议核对识别结果" });
  }
  if (meta.glareScore != null && Number(meta.glareScore) > 0.7) {
    warnings.push({ code: "GLARE", message: "局部可能反光，建议核对识别结果" });
  }
  // Quality check ONLY warns; NEVER rejects user photos
  return { accepted: true, warnings };
}

export function ingestImages(files = [], existingHashes = new Set()) {
  const accepted = [];
  const warnings = [];
  const seen = new Set(existingHashes);

  files.forEach((f, idx) => {
    const hash = f.hash || `${f.name || "img"}_${f.size || 0}_${idx}`;
    const isDup = seen.has(hash);
    if (isDup) warnings.push({ index: idx, code: "DUPLICATE_IMAGE", message: `疑似重复图片：${f.name || idx + 1}` });
    seen.add(hash);

    const q = checkImageQuality(f);
    for (const w of q.warnings) warnings.push({ index: idx, ...w });

    accepted.push({
      imageId: f.imageId || `img_${Date.now().toString(36)}_${idx}`,
      name: String(f.name || `page_${idx + 1}.jpg`),
      size: Number(f.size || 0),
      hash,
      pageNo: Number(f.pageNo || idx + 1),
      immutableOriginal: true,
      duplicateHint: isDup,
      warnings: q.warnings
    });
  });

  return { accepted, warnings };
}

export function detectMissingPages(pages = [], expectedTotal = 0) {
  if (!expectedTotal || expectedTotal <= 0) return [];
  const present = new Set(pages.map(p => Number(p.pageNo)).filter(n => Number.isInteger(n)));
  const missing = [];
  for (let i = 1; i <= expectedTotal; i++) {
    if (!present.has(i)) missing.push(i);
  }
  return missing;
}
