import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyOtpMock, exchangeCodeForSessionMock, redirectMock } = vi.hoisted(
  () => ({
    verifyOtpMock: vi.fn(),
    exchangeCodeForSessionMock: vi.fn(),
    redirectMock: vi.fn((url: URL) => ({
      location: url.pathname + url.search,
    })),
  }),
);

vi.mock("next/server", () => ({
  NextResponse: {
    redirect: redirectMock,
  },
}));

vi.mock("../../../infrastructure/database/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      verifyOtp: verifyOtpMock,
      exchangeCodeForSession: exchangeCodeForSessionMock,
    },
  })),
}));

import { GET } from "./route";

function makeRequest(urlString: string) {
  const parsed = new URL(urlString);
  return {
    url: urlString,
    nextUrl: {
      pathname: parsed.pathname,
      search: parsed.search,
      clone() {
        return new URL(urlString);
      },
    },
  };
}

describe("auth recovery route", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    verifyOtpMock.mockReset();
    exchangeCodeForSessionMock.mockReset();
  });

  it("troca o código PKCE válido e redireciona sempre para /reset-password", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });

    const res = (await GET(
      makeRequest(
        "https://mei-financ.vercel.app/auth/recovery?code=pkce-recovery",
      ) as never,
    )) as unknown as { location: string };

    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith("pkce-recovery");
    expect(res.location).toBe("/reset-password");
  });

  it("verifica token_hash de recuperação e redireciona para /reset-password", async () => {
    verifyOtpMock.mockResolvedValue({ error: null });

    const res = (await GET(
      makeRequest(
        "https://mei-financ.vercel.app/auth/recovery?token_hash=hash-123",
      ) as never,
    )) as unknown as { location: string };

    expect(verifyOtpMock).toHaveBeenCalledWith({
      type: "recovery",
      token_hash: "hash-123",
    });
    expect(res.location).toBe("/reset-password");
  });

  it("redireciona para /forgot-password?erro=link quando o código expirou", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({
      error: { message: "expired" },
    });

    const res = (await GET(
      makeRequest(
        "https://mei-financ.vercel.app/auth/recovery?code=expired",
      ) as never,
    )) as unknown as { location: string };

    expect(res.location).toBe("/forgot-password?erro=link");
  });

  it("redireciona para /forgot-password?erro=link quando não há código nem token", async () => {
    const res = (await GET(
      makeRequest("https://mei-financ.vercel.app/auth/recovery") as never,
    )) as unknown as { location: string };

    expect(res.location).toBe("/forgot-password?erro=link");
  });
});
