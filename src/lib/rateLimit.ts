import "server-only";

/**
 * 인스턴스 메모리 기반 고정 창(fixed window) 속도 제한.
 * 서버리스에서는 인스턴스마다 따로 계산되므로 "남용 완화" 수준이다.
 * 비용과 직결되는 AI 분석 한도는 DB 기반으로 별도 강제한다 (lib/quota.ts).
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  if (process.env.RATE_LIMIT_DISABLED === "true") return { ok: true, retryAfterSec: 0 };
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 50_000) sweep(now);
    return { ok: true, retryAfterSec: 0 };
  }
  b.count += 1;
  if (b.count > limit) return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  return { ok: true, retryAfterSec: 0 };
}

function sweep(now: number) {
  for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
}

export function resetRateLimits() {
  buckets.clear();
}
