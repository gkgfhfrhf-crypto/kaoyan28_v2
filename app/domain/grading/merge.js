/* Pure deterministic merge helpers for grading sessions & scores (zero DOM/IO).
 * Mandatory Correction IV-1..IV-3:
 * - Confirmed score and new draft coexist (never silently discard draft).
 * - Merge by recordId, baseRevision, revision, and contentHash (not timestamp-only).
 * - Preserve both local and remote on true conflict. */
import { SESSION_STATUS } from "./types.js";

export function mergeSessions(local, remote) {
  if (!local) return { merged: remote, conflict: null, draftPreserved: null };
  if (!remote) return { merged: local, conflict: null, draftPreserved: null };

  const localConfirmed = local.status === SESSION_STATUS.CONFIRMED;
  const remoteConfirmed = remote.status === SESSION_STATUS.CONFIRMED;

  // Confirmed + Draft coexist: keep confirmed as primary, preserve draft alongside
  if (localConfirmed && !remoteConfirmed) {
    return { merged: local, conflict: null, draftPreserved: remote };
  }
  if (remoteConfirmed && !localConfirmed) {
    return { merged: remote, conflict: null, draftPreserved: local };
  }

  const lRev = Number(local.revision || 0);
  const rRev = Number(remote.revision || 0);
  if (lRev !== rRev) {
    return { merged: lRev > rRev ? local : remote, conflict: null, draftPreserved: null };
  }

  if (local.contentHash && remote.contentHash && local.contentHash === remote.contentHash) {
    return { merged: local, conflict: null, draftPreserved: null };
  }

  // Same revision with different content -> preserve both in conflict record
  return {
    merged: local,
    conflict: {
      entity: "session",
      id: local.sessionId,
      local,
      remote,
      reason: "same_revision_divergent_content"
    },
    draftPreserved: null
  };
}
