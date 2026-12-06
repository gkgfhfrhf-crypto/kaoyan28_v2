/* Injectable localStorage adapter (supports in-memory fake for zero-DOM unit tests). */

export function createLsAdapter(storage = null) {
  const backend = storage || (typeof localStorage !== "undefined" ? localStorage : null);
  const mem = new Map();

  const rawGet = key => (backend ? backend.getItem(key) : (mem.has(key) ? mem.get(key) : null));
  const rawSet = (key, val) => {
    if (backend) backend.setItem(key, val);
    else mem.set(key, val);
  };
  const rawRemove = key => {
    if (backend) backend.removeItem(key);
    else mem.delete(key);
  };

  return {
    get(key, fallback = null) {
      try {
        const s = rawGet(key);
        return s == null ? fallback : JSON.parse(s);
      } catch (_) {
        return fallback;
      }
    },
    set(key, val) {
      rawSet(key, JSON.stringify(val));
      return val;
    },
    patch(key, partial = {}) {
      const cur = this.get(key, {});
      const base = cur && typeof cur === "object" && !Array.isArray(cur) ? cur : {};
      const next = { ...base, ...partial };
      this.set(key, next);
      return next;
    },
    remove(key) {
      rawRemove(key);
    },
    keys() {
      return backend ? Object.keys(backend) : [...mem.keys()];
    }
  };
}
