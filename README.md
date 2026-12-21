# volatile-web-audit

Zero-dependency browser storage forensics and volatile RAM-only session verifier, engineered by **Blackward LLC** for **Hadal Zone™** Paired Web.

## Problem Statement

Most web messengers quietly persist decrypted timelines, media thumbnails, contact caches, and session state inside browser profile directories (`IndexedDB`, `LocalStorage`, `Cache API`, and `Service Worker` caches). Closing the browser tab does not remove those artifacts from SSDs or OS backups.

`volatile-web-audit` inspects an origin's client-side persistence surfaces in one call and reports whether the session leaves **`0 B` (`CLEAN_0B`)** or **`RESIDUE_DETECTED`**, plus provides an explicit byte-buffer zeroization helper for `Uint8Array` / `WebAssembly.Memory` buffers.

## Inspected Surfaces

| Surface | API Queried | What It Catches |
| :--- | :--- | :--- |
| **LocalStorage** | `window.localStorage` | Persistent key/value tokens, preferences, cached metadata |
| **SessionStorage** | `window.sessionStorage` | Tab-scoped plaintext drafts and session markers |
| **IndexedDB** | `indexedDB.databases()` | Decrypted message tables, media blobs, local key stores |
| **Cache API** | `caches.keys()` | Offline application shells and cached media responses |
| **Service Workers** | `navigator.serviceWorker.getRegistrations()` | Background interceptors and persistent offline workers |
| **StorageManager** | `navigator.storage.estimate()` | Origin-level disk usage estimate reported by the browser |

## Usage

### 1. In JavaScript / TypeScript (ESM, Zero Dependencies)

```js
import { auditBrowserStorage, formatAuditReport, zeroizeBuffer } from "@blackward-llc/volatile-web-audit";

const report = await auditBrowserStorage();
console.log(formatAuditReport(report));

if (report.status !== "CLEAN_0B") {
  console.warn("Persistent browser storage detected:", report.checks);
}

// Explicitly zeroize sensitive in-memory byte buffers on session lock / teardown
const ephemeralKey = new Uint8Array(32);
crypto.getRandomValues(ephemeralKey);
zeroizeBuffer(ephemeralKey);
```

### 2. Instant Browser DevTools Verification

Paste [`dist/devtools-snippet.js`](./dist/devtools-snippet.js) directly into Chrome, Safari, or Firefox DevTools Console on any web application to print a live storage table (`CLEAN_0B` vs `RESIDUE_DETECTED`).

## Threat Model & Honest Operational Boundaries

`volatile-web-audit` verifies **JavaScript-accessible persistent browser storage APIs** for the active origin. It does **not** claim to eliminate lower-level OS or browser internals:

- **HTTP Disk Cache & `bfcache`:** Servers delivering volatile web apps should pair client-side discipline with `Cache-Control: no-store, max-age=0` and `Pragma: no-cache` HTTP headers.
- **OS Swap / Hibernation / Crash Dumps:** Operating systems may page RAM to disk under memory pressure unless full-disk encryption and swap controls are enabled on the host.
- **JavaScript String Immutability:** Immutable JS `String` objects cannot be overwritten in place by userland code; sensitive keys and plaintext payloads should live in `Uint8Array` or `WebAssembly.Memory` buffers zeroized on teardown.
- **Browser API Restrictions:** Some browsers (such as Firefox Private Browsing or older Safari versions) restrict `indexedDB.databases()` or `caches.keys()`, in which case `supported: false` is reported honestly rather than faked as zero.

Read the full engineering analysis:
- [RAM-Only Paired Web Explained](https://hadalzone.io/blog/ram-only-paired-web-vs-browser-storage/)
- [Hadal Zone™ Architecture Whitepaper (BW-WP-HZ-001)](https://blackward.io/whitepaper/hadal-zone-architecture/)
- [Jurisdiction & Law Enforcement Boundaries](https://hadalzone.io/transparency/)

## Testing

Requires Node.js `>= 20` (uses the built-in `node:test` runner, zero `npm install` needed):

```bash
npm test
```

## Security Disclosure

Please report security issues privately to `security@blackward.io`. See [`SECURITY.md`](./SECURITY.md) and `https://blackward.io/.well-known/security.txt`.

## License

Dual-licensed under either of:

- Apache License, Version 2.0 ([LICENSE-APACHE](./LICENSE-APACHE))
- MIT License ([LICENSE-MIT](./LICENSE-MIT))

at your option.

Copyright © 2026 Blackward LLC. Hadal Zone™ is a trademark of Blackward LLC.
