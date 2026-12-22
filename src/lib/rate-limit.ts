interface AttemptRecord {
  count: number;
  windowStartMs: number;
  blockedUntilMs: number;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 menit
const BLOCK_DURATION_MS = 15 * 60 * 1000; // 15 menit
const MAX_FAILS_PER_ACCOUNT_IP = 5;
const MAX_FAILS_PER_IP = 25;
const MAX_STORE_ENTRIES = 5000;

const globalForRateLimit = globalThis as unknown as {
  __loginRateLimitStore?: Map<string, AttemptRecord>;
};

function getStore(): Map<string, AttemptRecord> {
  if (!globalForRateLimit.__loginRateLimitStore) {
    globalForRateLimit.__loginRateLimitStore = new Map();
  }
  return globalForRateLimit.__loginRateLimitStore;
}

function pruneStore(store: Map<string, AttemptRecord>, nowMs: number) {
  if (store.size <= 500) return;
  for (const [key, rec] of store.entries()) {
    const expiredBlock = rec.blockedUntilMs > 0 && nowMs > rec.blockedUntilMs;
    const expiredWindow =
      rec.blockedUntilMs === 0 && nowMs - rec.windowStartMs > WINDOW_MS;
    if (expiredBlock || expiredWindow) {
      store.delete(key);
    }
  }
  // Jika masih penuh oleh serangan spam banyak key, buang entri tertua
  if (store.size > MAX_STORE_ENTRIES) {
    const excess = store.size - MAX_STORE_ENTRIES;
    let removed = 0;
    for (const key of store.keys()) {
      store.delete(key);
      removed++;
      if (removed >= excess) break;
    }
  }
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

function getBucketKeys(ip: string, identifier: string) {
  const normId = identifier.trim().toLowerCase().slice(0, 120);
  return {
    accountIpKey: `acct:${ip}:${normId}`,
    ipKey: `ip:${ip}`,
  };
}

function checkBucket(
  store: Map<string, AttemptRecord>,
  key: string,
  nowMs: number
): number {
  const rec = store.get(key);
  if (!rec) return 0;

  if (rec.blockedUntilMs > nowMs) {
    return Math.ceil((rec.blockedUntilMs - nowMs) / 1000);
  }

  if (
    (rec.blockedUntilMs > 0 && rec.blockedUntilMs <= nowMs) ||
    nowMs - rec.windowStartMs > WINDOW_MS
  ) {
    store.delete(key);
  }

  return 0;
}

function incrementBucket(
  store: Map<string, AttemptRecord>,
  key: string,
  limit: number,
  nowMs: number
): number {
  const existing = store.get(key);
  let rec: AttemptRecord;

  if (
    !existing ||
    (existing.blockedUntilMs > 0 && existing.blockedUntilMs <= nowMs) ||
    nowMs - existing.windowStartMs > WINDOW_MS
  ) {
    rec = { count: 1, windowStartMs: nowMs, blockedUntilMs: 0 };
  } else {
    rec = {
      count: existing.count + 1,
      windowStartMs: existing.windowStartMs,
      blockedUntilMs: existing.blockedUntilMs,
    };
  }

  if (rec.count >= limit) {
    rec.blockedUntilMs = nowMs + BLOCK_DURATION_MS;
    store.set(key, rec);
    return Math.ceil(BLOCK_DURATION_MS / 1000);
  }

  store.set(key, rec);
  return 0;
}

export function checkLoginRateLimit(
  ip: string,
  identifier: string,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const store = getStore();
  pruneStore(store, nowMs);

  const { accountIpKey, ipKey } = getBucketKeys(ip, identifier);
  const acctWait = checkBucket(store, accountIpKey, nowMs);
  const ipWait = checkBucket(store, ipKey, nowMs);
  const retryAfterSeconds = Math.max(acctWait, ipWait);

  return {
    allowed: retryAfterSeconds === 0,
    retryAfterSeconds,
  };
}

export function recordLoginFailure(
  ip: string,
  identifier: string,
  nowMs: number = Date.now()
): { blocked: boolean; retryAfterSeconds: number } {
  const store = getStore();
  pruneStore(store, nowMs);

  const { accountIpKey, ipKey } = getBucketKeys(ip, identifier);
  const acctWait = incrementBucket(
    store,
    accountIpKey,
    MAX_FAILS_PER_ACCOUNT_IP,
    nowMs
  );
  const ipWait = incrementBucket(store, ipKey, MAX_FAILS_PER_IP, nowMs);
  const retryAfterSeconds = Math.max(acctWait, ipWait);

  return {
    blocked: retryAfterSeconds > 0,
    retryAfterSeconds,
  };
}

export function clearLoginFailures(ip: string, identifier: string): void {
  const store = getStore();
  const { accountIpKey } = getBucketKeys(ip, identifier);
  store.delete(accountIpKey);
}

export function formatRetryWaitId(seconds: number): string {
  if (seconds >= 60) {
    const mins = Math.ceil(seconds / 60);
    return `${mins} menit`;
  }
  return `${Math.max(1, seconds)} detik`;
}
