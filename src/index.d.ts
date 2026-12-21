export interface WebStorageCheck {
  supported: boolean;
  keyCount: number;
  approxBytes: number;
  keys: string[];
}

export interface IndexedDBCheck {
  supported: boolean;
  databaseCount: number;
  databases: string[];
}

export interface CacheStorageCheck {
  supported: boolean;
  cacheCount: number;
  caches: string[];
}

export interface ServiceWorkerCheck {
  supported: boolean;
  registrationCount: number;
  scopes: string[];
}

export interface StorageEstimateCheck {
  supported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
}

export interface VolatileAuditReport {
  status: "CLEAN_0B" | "RESIDUE_DETECTED";
  timestamp: string;
  origin: string;
  totalResidueSignals: number;
  checks: {
    localStorage: WebStorageCheck;
    sessionStorage: WebStorageCheck;
    indexedDB: IndexedDBCheck;
    cacheStorage: CacheStorageCheck;
    serviceWorkers: ServiceWorkerCheck;
    storageEstimate: StorageEstimateCheck;
  };
}

export function auditBrowserStorage(env?: Record<string, unknown>): Promise<VolatileAuditReport>;
export function formatAuditReport(report: VolatileAuditReport): string;
export function zeroizeBuffer(
  buffer: Uint8Array | Int8Array | Uint16Array | Uint32Array | null | undefined
): boolean;
