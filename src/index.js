/**
 * @blackward-llc/volatile-web-audit
 * Zero-dependency browser storage forensics & volatile session verifier.
 *
 * Copyright (c) 2026 Blackward LLC
 * Dual-licensed under Apache-2.0 OR MIT.
 */

/**
 * Estimates UTF-16 byte size of a Web Storage object (localStorage / sessionStorage).
 * @param {Storage | undefined | null} storage
 * @returns {{ supported: boolean, keyCount: number, approxBytes: number, keys: string[] }}
 */
function inspectWebStorage(storage) {
  if (!storage || typeof storage.length !== "number" || typeof storage.key !== "function") {
    return { supported: false, keyCount: 0, approxBytes: 0, keys: [] };
  }
  const keys = [];
  let approxBytes = 0;
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k !== null) {
      keys.push(k);
      const v = typeof storage.getItem === "function" ? storage.getItem(k) ?? "" : "";
      approxBytes += (k.length + v.length) * 2;
    }
  }
  return {
    supported: true,
    keyCount: keys.length,
    approxBytes,
    keys,
  };
}

/**
 * Audits persistent browser storage surfaces for an origin to verify whether a
 * web application leaves disk-backed residue across IndexedDB, LocalStorage,
 * SessionStorage, Cache API, Service Workers, and StorageManager estimates.
 *
 * @param {Record<string, any>} [env] Optional environment override (defaults to globalThis)
 * @returns {Promise<{
 *   status: "CLEAN_0B" | "RESIDUE_DETECTED",
 *   timestamp: string,
 *   origin: string,
 *   totalResidueSignals: number,
 *   checks: {
 *     localStorage: { supported: boolean, keyCount: number, approxBytes: number, keys: string[] },
 *     sessionStorage: { supported: boolean, keyCount: number, approxBytes: number, keys: string[] },
 *     indexedDB: { supported: boolean, databaseCount: number, databases: string[] },
 *     cacheStorage: { supported: boolean, cacheCount: number, caches: string[] },
 *     serviceWorkers: { supported: boolean, registrationCount: number, scopes: string[] },
 *     storageEstimate: { supported: boolean, usageBytes: number | null, quotaBytes: number | null }
 *   }
 * }>}
 */
export async function auditBrowserStorage(env = globalThis) {
  const local = inspectWebStorage(env?.localStorage);
  const session = inspectWebStorage(env?.sessionStorage);

  // IndexedDB
  let indexedDB = { supported: false, databaseCount: 0, databases: [] };
  if (env?.indexedDB && typeof env.indexedDB.databases === "function") {
    try {
      const dbs = await env.indexedDB.databases();
      const names = Array.isArray(dbs)
        ? dbs.map((d) => String(d?.name ?? "(unnamed)"))
        : [];
      indexedDB = { supported: true, databaseCount: names.length, databases: names };
    } catch {
      indexedDB = { supported: false, databaseCount: 0, databases: [] };
    }
  }

  // Cache API
  let cacheStorage = { supported: false, cacheCount: 0, caches: [] };
  if (env?.caches && typeof env.caches.keys === "function") {
    try {
      const names = await env.caches.keys();
      const list = Array.isArray(names) ? names.map(String) : [];
      cacheStorage = { supported: true, cacheCount: list.length, caches: list };
    } catch {
      cacheStorage = { supported: false, cacheCount: 0, caches: [] };
    }
  }

  // Service Workers
  let serviceWorkers = { supported: false, registrationCount: 0, scopes: [] };
  if (
    env?.navigator?.serviceWorker &&
    typeof env.navigator.serviceWorker.getRegistrations === "function"
  ) {
    try {
      const regs = await env.navigator.serviceWorker.getRegistrations();
      const scopes = Array.isArray(regs)
        ? regs.map((r) => String(r?.scope ?? "(unknown)"))
        : [];
      serviceWorkers = { supported: true, registrationCount: scopes.length, scopes };
    } catch {
      serviceWorkers = { supported: false, registrationCount: 0, scopes: [] };
    }
  }

  // StorageManager estimate
  let storageEstimate = { supported: false, usageBytes: null, quotaBytes: null };
  if (
    env?.navigator?.storage &&
    typeof env.navigator.storage.estimate === "function"
  ) {
    try {
      const est = await env.navigator.storage.estimate();
      storageEstimate = {
        supported: true,
        usageBytes: typeof est?.usage === "number" ? est.usage : null,
        quotaBytes: typeof est?.quota === "number" ? est.quota : null,
      };
    } catch {
      storageEstimate = { supported: false, usageBytes: null, quotaBytes: null };
    }
  }

  const totalResidueSignals =
    local.keyCount +
    session.keyCount +
    indexedDB.databaseCount +
    cacheStorage.cacheCount +
    serviceWorkers.registrationCount +
    (storageEstimate.usageBytes && storageEstimate.usageBytes > 0 ? 1 : 0);

  return {
    status: totalResidueSignals === 0 ? "CLEAN_0B" : "RESIDUE_DETECTED",
    timestamp: new Date().toISOString(),
    origin: String(env?.location?.origin ?? "unknown"),
    totalResidueSignals,
    checks: {
      localStorage: local,
      sessionStorage: session,
      indexedDB,
      cacheStorage,
      serviceWorkers,
      storageEstimate,
    },
  };
}

/**
 * Formats an audit report as a clean plain-text table for DevTools or CI output.
 * @param {Awaited<ReturnType<typeof auditBrowserStorage>>} report
 * @returns {string}
 */
export function formatAuditReport(report) {
  const c = report.checks;
  const lines = [
    `VOLATILE WEB STORAGE AUDIT — ${report.status}`,
    `Origin          : ${report.origin}`,
    `Timestamp       : ${report.timestamp}`,
    `--------------------------------------------------`,
    `LocalStorage    : ${c.localStorage.supported ? `${c.localStorage.keyCount} keys (~${c.localStorage.approxBytes} B)` : "unsupported"}`,
    `SessionStorage  : ${c.sessionStorage.supported ? `${c.sessionStorage.keyCount} keys (~${c.sessionStorage.approxBytes} B)` : "unsupported"}`,
    `IndexedDB       : ${c.indexedDB.supported ? `${c.indexedDB.databaseCount} databases` : "unsupported"}`,
    `Cache API       : ${c.cacheStorage.supported ? `${c.cacheStorage.cacheCount} caches` : "unsupported"}`,
    `Service Workers : ${c.serviceWorkers.supported ? `${c.serviceWorkers.registrationCount} registrations` : "unsupported"}`,
    `StorageManager  : ${c.storageEstimate.supported && c.storageEstimate.usageBytes !== null ? `${c.storageEstimate.usageBytes} B used` : "unsupported"}`,
    `--------------------------------------------------`,
    `Residue Signals : ${report.totalResidueSignals}`,
  ];
  return lines.join("\n");
}

/**
 * Explicitly overwrites an in-memory TypedArray byte buffer with zeroes.
 * Note: JavaScript engines may retain copies of immutable strings or GC heaps;
 * keep sensitive material in Uint8Array / WebAssembly.Memory buffers and wipe
 * them before dropping references.
 *
 * @param {Uint8Array | Int8Array | Uint16Array | Uint32Array | null | undefined} buffer
 * @returns {boolean} True if a buffer was zeroized
 */
export function zeroizeBuffer(buffer) {
  if (!buffer || typeof buffer.fill !== "function") {
    return false;
  }
  buffer.fill(0);
  return true;
}
