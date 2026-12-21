import test from "node:test";
import assert from "node:assert/strict";
import { auditBrowserStorage, formatAuditReport, zeroizeBuffer } from "../src/index.js";

function createMemoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    key(i) {
      return Array.from(map.keys())[i] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
  };
}

test("reports CLEAN_0B when all browser storage surfaces are empty", async () => {
  const env = {
    location: { origin: "https://hadalzone.io" },
    localStorage: createMemoryStorage(),
    sessionStorage: createMemoryStorage(),
    indexedDB: { databases: async () => [] },
    caches: { keys: async () => [] },
    navigator: {
      serviceWorker: { getRegistrations: async () => [] },
      storage: { estimate: async () => ({ usage: 0, quota: 1024 * 1024 }) },
    },
  };

  const report = await auditBrowserStorage(env);
  assert.equal(report.status, "CLEAN_0B");
  assert.equal(report.totalResidueSignals, 0);
  assert.equal(report.origin, "https://hadalzone.io");
  assert.equal(report.checks.storageEstimate.usageBytes, 0);

  const formatted = formatAuditReport(report);
  assert.match(formatted, /CLEAN_0B/);
  assert.match(formatted, /0 B used/);
});

test("detects RESIDUE_DETECTED across IndexedDB, LocalStorage, Cache API, and Service Workers", async () => {
  const env = {
    location: { origin: "https://example-web-messenger.test" },
    localStorage: createMemoryStorage({ session_token: "abc123", theme: "dark" }),
    sessionStorage: createMemoryStorage({ draft: "hello" }),
    indexedDB: { databases: async () => [{ name: "messages_db" }, { name: "media_blobs" }] },
    caches: { keys: async () => ["app-shell-v1"] },
    navigator: {
      serviceWorker: { getRegistrations: async () => [{ scope: "https://example-web-messenger.test/" }] },
      storage: { estimate: async () => ({ usage: 412800000, quota: 1000000000 }) },
    },
  };

  const report = await auditBrowserStorage(env);
  assert.equal(report.status, "RESIDUE_DETECTED");
  assert.equal(report.checks.localStorage.keyCount, 2);
  assert.equal(report.checks.sessionStorage.keyCount, 1);
  assert.equal(report.checks.indexedDB.databaseCount, 2);
  assert.equal(report.checks.cacheStorage.cacheCount, 1);
  assert.equal(report.checks.serviceWorkers.registrationCount, 1);
  assert.equal(report.totalResidueSignals, 8);
});

test("gracefully handles restricted environments where optional APIs are missing or throw", async () => {
  const env = {
    location: { origin: "null" },
    indexedDB: {
      databases: async () => {
        throw new Error("SecurityError");
      },
    },
    caches: {
      keys: async () => {
        throw new Error("SecurityError");
      },
    },
  };

  const report = await auditBrowserStorage(env);
  assert.equal(report.status, "CLEAN_0B");
  assert.equal(report.checks.localStorage.supported, false);
  assert.equal(report.checks.indexedDB.supported, false);
  assert.equal(report.checks.cacheStorage.supported, false);
  assert.equal(report.checks.storageEstimate.supported, false);
});

test("zeroizeBuffer overwrites sensitive Uint8Array bytes in place", () => {
  const secret = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x42]);
  assert.equal(zeroizeBuffer(secret), true);
  assert.deepEqual(Array.from(secret), [0, 0, 0, 0, 0]);
  assert.equal(zeroizeBuffer(null), false);
});
