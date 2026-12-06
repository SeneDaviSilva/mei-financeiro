import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirectMock, getClaimsMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  getClaimsMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("../database/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getClaims: getClaimsMock,
    },
  })),
}));

import { requireAuth } from "./require-auth";

describe("requireAuth", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    getClaimsMock.mockReset();
  });

  it("retorna o identificador do usuário quando a sessão é válida", async () => {
    getClaimsMock.mockResolvedValue({
      data: { claims: { sub: "user-123" } },
      error: null,
    });

    await expect(requireAuth()).resolves.toBe("user-123");
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("redireciona para /login quando getClaims retorna erro", async () => {
    getClaimsMock.mockResolvedValue({
      data: null,
      error: { message: "JWT expired" },
    });

    await expect(requireAuth()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(redirectMock).toHaveBeenCalledWith("/login");
  });

  it("redireciona para /login quando o claim sub está ausente ou vazio", async () => {
    getClaimsMock.mockResolvedValue({
      data: { claims: { sub: "" } },
      error: null,
    });

    await expect(requireAuth()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(redirectMock).toHaveBeenCalledWith("/login");
  });
});
