/* Generic IndexedDB helper with idempotent migration runner (never alters legacy DB versions). */

export function openIdb(name, version, onUpgrade) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = event => {
      if (typeof onUpgrade === "function") onUpgrade(req.result, event.oldVersion, event.newVersion);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function ensureStore(db, name, options, indexes = []) {
  const store = db.objectStoreNames.contains(name)
    ? null
    : db.createObjectStore(name, options);
  if (store) {
    for (const idx of indexes) {
      store.createIndex(idx.name, idx.keyPath || idx.name, idx.options || { unique: false });
    }
  }
  return store;
}

export function idbTx(db, storeName, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    try {
      result = fn(store, tx);
    } catch (err) {
      try { tx.abort(); } catch (_) {}
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(result && "result" in result ? result.result : result);
    tx.onerror = () => reject(tx.error || new Error(`IDB tx failed on ${storeName}`));
    tx.onabort = () => reject(tx.error || new Error(`IDB tx aborted on ${storeName}`));
  });
}

export async function idbGet(db, storeName, key) {
  return idbTx(db, storeName, "readonly", s => s.get(key));
}

export async function idbGetAll(db, storeName) {
  return idbTx(db, storeName, "readonly", s => s.getAll());
}

export async function idbPut(db, storeName, value) {
  await idbTx(db, storeName, "readwrite", s => s.put(value));
  return true;
}

export async function idbDelete(db, storeName, key) {
  await idbTx(db, storeName, "readwrite", s => s.delete(key));
  return true;
}

export async function runMigrations(db, migrations = []) {
  const applied = [];
  const skipped = [];
  for (const m of migrations) {
    const existing = await idbGet(db, "migrations", m.id);
    if (existing) {
      skipped.push(m.id);
      continue;
    }
    await m.up(db);
    await idbPut(db, "migrations", {
      id: m.id,
      appliedAt: new Date().toISOString(),
      checksum: m.checksum || ""
    });
    applied.push(m.id);
  }
  return { applied, skipped };
}
