/* Paste directly into browser DevTools Console to audit any web origin for persistent storage residue. */
(async () => {
  const ls = globalThis.localStorage ? globalThis.localStorage.length : 0;
  const ss = globalThis.sessionStorage ? globalThis.sessionStorage.length : 0;
  const idb = globalThis.indexedDB?.databases ? (await globalThis.indexedDB.databases()).length : -1;
  const cachesCount = globalThis.caches?.keys ? (await globalThis.caches.keys()).length : -1;
  const swCount = globalThis.navigator?.serviceWorker?.getRegistrations
    ? (await globalThis.navigator.serviceWorker.getRegistrations()).length
    : -1;
  const est = globalThis.navigator?.storage?.estimate ? await globalThis.navigator.storage.estimate() : null;
  const usage = typeof est?.usage === "number" ? est.usage : null;
  const residue =
    ls + ss + Math.max(0, idb) + Math.max(0, cachesCount) + Math.max(0, swCount) + (usage && usage > 0 ? 1 : 0);
  console.table({
    origin: globalThis.location?.origin ?? "unknown",
    status: residue === 0 ? "CLEAN_0B" : "RESIDUE_DETECTED",
    localStorage_keys: ls,
    sessionStorage_keys: ss,
    indexedDB_databases: idb,
    cacheAPI_caches: cachesCount,
    serviceWorkers: swCount,
    storageManager_usage_bytes: usage,
  });
})();
