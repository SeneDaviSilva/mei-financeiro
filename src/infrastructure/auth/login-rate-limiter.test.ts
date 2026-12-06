import { describe, expect, it } from "vitest";
import {
  extractClientIp,
  SlidingWindowRateLimiter,
} from "./login-rate-limiter";

describe("SlidingWindowRateLimiter", () => {
  it("permite tentativas abaixo do limite e bloqueia após atingir o máximo", () => {
    const limiter = new SlidingWindowRateLimiter({
      maxAttempts: 3,
      windowMs: 60_000,
    });

    const t0 = 1_000_000;
    expect(limiter.check("ip:email", t0)).toEqual({ allowed: true });

    limiter.recordFailure("ip:email", t0 + 100);
    limiter.recordFailure("ip:email", t0 + 200);
    expect(limiter.check("ip:email", t0 + 300)).toEqual({ allowed: true });

    limiter.recordFailure("ip:email", t0 + 400);
    const blocked = limiter.check("ip:email", t0 + 500);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    }

    // Depois da janela expirar, libera automaticamente.
    expect(limiter.check("ip:email", t0 + 61_000)).toEqual({ allowed: true });
  });

  it("zera o contador quando reset é chamado após login válido", () => {
    const limiter = new SlidingWindowRateLimiter({
      maxAttempts: 2,
      windowMs: 60_000,
    });

    const t0 = 1_000_000;
    limiter.recordFailure("ip:email", t0);
    limiter.recordFailure("ip:email", t0 + 10);
    expect(limiter.check("ip:email", t0 + 20).allowed).toBe(false);

    limiter.reset("ip:email");
    expect(limiter.check("ip:email", t0 + 30)).toEqual({ allowed: true });
  });

  it("extrai o primeiro IP válido dos cabeçalhos de proxy", () => {
    expect(
      extractClientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" })),
    ).toBe("203.0.113.9");
    expect(
      extractClientIp(new Headers({ "x-real-ip": "198.51.100.2" })),
    ).toBe("198.51.100.2");
    expect(extractClientIp(new Headers())).toBe("unknown");
  });
});
