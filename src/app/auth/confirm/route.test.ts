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

import { GET, sanitizeNextPath } from "./route";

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

describe("auth confirm route", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    verifyOtpMock.mockReset();
    exchangeCodeForSessionMock.mockReset();
  });

  it("bloqueia tentativas de Open Redirect em sanitizeNextPath", () => {
    expect(sanitizeNextPath("/transactions?month=6")).toBe(
      "/transactions?month=6",
    );
    expect(sanitizeNextPath("%2Freset-password")).toBe("/reset-password");
    expect(sanitizeNextPath("%2F%2Fevil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.com/phishing")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath(null)).toBe("/dashboard");
    expect(sanitizeNextPath(null, "/reset-password")).toBe("/reset-password");
  });

  it("verifica OTP válido e redireciona para o caminho seguro", async () => {
    verifyOtpMock.mockResolvedValue({ error: null });

    const res = (await GET(
      makeRequest(
        "http://localhost:3000/auth/confirm?token_hash=abc123&type=signup&next=/das",
      ) as never,
    )) as unknown as { location: string };

    expect(verifyOtpMock).toHaveBeenCalledWith({
      type: "signup",
      token_hash: "abc123",
    });
    expect(res.location).toBe("/das");
  });

  it("aceita código PKCE válido e ignora next malicioso", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });

    const res = (await GET(
      makeRequest(
        "http://localhost:3000/auth/confirm?code=pkce-code&next=//evil.com",
      ) as never,
    )) as unknown as { location: string };

    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith("pkce-code");
    expect(res.location).toBe("/dashboard");
  });

  it("redireciona para /login quando token é inválido ou ausente", async () => {
    verifyOtpMock.mockResolvedValue({ error: { message: "expired" } });

    const res = (await GET(
      makeRequest(
        "http://localhost:3000/auth/confirm?token_hash=bad&type=signup",
      ) as never,
    )) as unknown as { location: string };

    expect(res.location).toBe("/login");
  });

  it("aceita link de recuperação e envia para /reset-password", async () => {
    verifyOtpMock.mockResolvedValue({ error: null });

    const res = (await GET(
      makeRequest(
        "http://localhost:3000/auth/confirm?token_hash=abc&type=recovery&next=/reset-password",
      ) as never,
    )) as unknown as { location: string };

    expect(verifyOtpMock).toHaveBeenCalledWith({
      type: "recovery",
      token_hash: "abc",
    });
    expect(res.location).toBe("/reset-password");
  });

  it("leva link de recuperação inválido para /forgot-password", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: { message: "expired" } });

    const res = (await GET(
      makeRequest(
        "http://localhost:3000/auth/confirm?code=old&next=%2Freset-password",
      ) as never,
    )) as unknown as { location: string };

    expect(res.location).toBe("/forgot-password?erro=link");
  });
});
