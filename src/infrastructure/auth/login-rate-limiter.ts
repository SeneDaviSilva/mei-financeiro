export type RateLimitCheckResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterSeconds: number };

interface Bucket {
  timestamps: number[];
}

export interface SlidingWindowRateLimiterOptions {
  readonly maxAttempts: number;
  readonly windowMs: number;
  readonly maxBuckets?: number;
}

/**
 * Limitador em janela deslizante para conter tentativas repetidas de força
 * bruta e credential stuffing no processo do servidor, com teto de memória.
 */
export class SlidingWindowRateLimiter {
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly maxBuckets: number;
  private readonly buckets = new Map<string, Bucket>();

  constructor(options: SlidingWindowRateLimiterOptions) {
    this.maxAttempts = options.maxAttempts;
    this.windowMs = options.windowMs;
    this.maxBuckets = options.maxBuckets ?? 2000;
  }

  check(key: string, nowMs = Date.now()): RateLimitCheckResult {
    const bucket = this.prune(key, nowMs);
    if (!bucket || bucket.timestamps.length < this.maxAttempts) {
      return { allowed: true };
    }

    const oldest = bucket.timestamps[0] ?? nowMs;
    const retryAfterMs = Math.max(1000, this.windowMs - (nowMs - oldest));
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recordFailure(key: string, nowMs = Date.now()): void {
    this.ensureCapacity(nowMs);
    const bucket = this.prune(key, nowMs) ?? { timestamps: [] };
    bucket.timestamps.push(nowMs);
    this.buckets.set(key, bucket);
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  clear(): void {
    this.buckets.clear();
  }

  private prune(key: string, nowMs: number): Bucket | undefined {
    const bucket = this.buckets.get(key);
    if (!bucket) {
      return undefined;
    }

    const cutoff = nowMs - this.windowMs;
    const recent = bucket.timestamps.filter((ts) => ts > cutoff);
    if (recent.length === 0) {
      this.buckets.delete(key);
      return undefined;
    }

    bucket.timestamps = recent;
    return bucket;
  }

  private ensureCapacity(nowMs: number): void {
    if (this.buckets.size < this.maxBuckets) {
      return;
    }

    for (const key of this.buckets.keys()) {
      this.prune(key, nowMs);
    }

    while (this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.buckets.delete(oldestKey);
    }
  }
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export const loginAccountLimiter = new SlidingWindowRateLimiter({
  maxAttempts: 5,
  windowMs: FIFTEEN_MINUTES_MS,
});

export const loginIpLimiter = new SlidingWindowRateLimiter({
  maxAttempts: 12,
  windowMs: FIFTEEN_MINUTES_MS,
});

export const registerIpLimiter = new SlidingWindowRateLimiter({
  maxAttempts: 5,
  windowMs: FIFTEEN_MINUTES_MS,
});

// Recuperação de senha: limita pedidos por IP e por e-mail para evitar envio
// em massa de e-mails (spam para a caixa de entrada de terceiros).
export const forgotPasswordIpLimiter = new SlidingWindowRateLimiter({
  maxAttempts: 5,
  windowMs: FIFTEEN_MINUTES_MS,
});

export const forgotPasswordEmailLimiter = new SlidingWindowRateLimiter({
  maxAttempts: 3,
  windowMs: FIFTEEN_MINUTES_MS,
});

export function extractClientIp(headersList: {
  get(name: string): string | null;
}): string {
  const forwardedFor = headersList.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headersList.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}
