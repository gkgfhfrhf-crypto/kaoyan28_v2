/* Pure sync conflict, tombstone, and grading payload sanitizer for kaoyan28_grading.json (zero DOM/IO).
 * Mandatory Corrections IV-1..IV-7:
 * - Confirmed score & new draft coexist.
 * - Conflicts preserve BOTH local & remote records.
 * - Tombstones prevent resurrection from long-offline devices.
 * - Strips/blocks original images, PDFs, full OCR text, API keys, tokens, and directory handles. */

const FORBIDDEN_SYNC_FIELDS = new Set([
  "apiKey", "api_key", "token", "secret", "directoryHandle", "handle",
  "rawImage", "originalImage", "dataUrl", "blob", "pdfBytes", "fullOcrText"
]);

export function sanitizeGradingSyncPayload(payload) {
  const walk = node => {
    if (node == null || typeof node !== "object") return node;
    if (Array.isArray(node)) return node.map(walk);
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (FORBIDDEN_SYNC_FIELDS.has(k) || /apikey|token|secret|handle|password/i.test(k)) continue;
      if (typeof v === "string" && /^data:(?:image|application\/pdf)/i.test(v)) continue;
      out[k] = walk(v);
    }
    return out;
  };
  return walk(payload);
}

export function mergeEntityMaps({ local = {}, remote = {}, tombstones = {} } = {}) {
  const merged = {};
  const conflicts = [];
  const preservedDrafts = [];
  const allIds = new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(tombstones)]);

  for (const id of allIds) {
    const l = local[id] || null;
    const r = remote[id] || null;
    const tomb = tombstones[id] || null;

    if (tomb) {
      // If either side has a newer revision than the tombstone, surface conflict instead of silent resurrection/deletion
      const lNewer = l && Number(l.revision || 0) > Number(tomb.revision || 0);
      const rNewer = r && Number(r.revision || 0) > Number(tomb.revision || 0);
      if (lNewer || rNewer) {
        conflicts.push({ id, reason: "delete_vs_edit_conflict", local: l, remote: r, tombstone: tomb });
        if (lNewer) merged[id] = l;
        else if (rNewer) merged[id] = r;
      }
      continue;
    }

    if (l && !r) { merged[id] = l; continue; }
    if (!l && r) { merged[id] = r; continue; }

    // Confirmed + Draft coexistence
    if (l.confirmed && !r.confirmed) {
      merged[id] = l;
      preservedDrafts.push(r);
      continue;
    }
    if (r.confirmed && !l.confirmed) {
      merged[id] = r;
      preservedDrafts.push(l);
      continue;
    }

    const lRev = Number(l.revision || 0);
    const rRev = Number(r.revision || 0);
    if (lRev !== rRev) {
      merged[id] = lRev > rRev ? l : r;
      continue;
    }
    if (l.contentHash && r.contentHash && l.contentHash === r.contentHash) {
      merged[id] = l;
      continue;
    }
    // Divergent same-revision conflict: preserve BOTH local and remote
    merged[id] = l;
    conflicts.push({ id, reason: "same_revision_divergent", local: l, remote: r });
  }

  return { merged, conflicts, preservedDrafts };
}
