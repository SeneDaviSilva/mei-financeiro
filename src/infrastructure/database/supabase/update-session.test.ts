import { beforeEach, describe, expect, it, vi } from "vitest";

interface CookieEntry {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

function createCookieJar(initial: CookieEntry[] = []) {
  const store = new Map<string, CookieEntry>();
  for (const item of initial) {
    store.set(item.name, item);
  }

  return {
    getAll: () => Array.from(store.values()),
    set: (nameOrCookie: string | CookieEntry, value?: string, options?: Record<string, unknown>) => {
      if (typeof nameOrCookie === "string") {
        store.set(nameOrCookie, { name: nameOrCookie, value: value ?? "", options });
      } else {
        store.set(nameOrCookie.name, nameOrCookie);
      }
    },
  };
}

const { createServerClientMock, getClaimsMock, nextMock, redirectMock } = vi.hoisted(() => {
  const getClaimsMock = vi.fn();
  const createServerClientMock = vi.fn();

  const nextMock = vi.fn(({ request }: { request: unknown }) => ({
    kind: "next",
    request,
    cookies: createCookieJar(),
    headers: new Headers(),
  }));

  const redirectMock = vi.fn((url: URL) => ({
    kind: "redirect",
    location: url.pathname + url.search,
    cookies: createCookieJar(),
    headers: new Headers(),
  }));

  return { createServerClientMock, getClaimsMock, nextMock, redirectMock };
});

vi.mock("@supabase/ssr", () => ({
  createServerClient: createServerClientMock,
}));

vi.mock("./env", () => ({
  getSupabaseEnv: () => ({
    url: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
  }),
}));

vi.mock("next/server", () => ({
  NextResponse: {
    next: nextMock,
    redirect: redirectMock,
  },
}));

import { updateSupabaseSession } from "./update-session";

function makeRequest(pathname: string, search = "") {
  const cookies = createCookieJar([{ name: "sb-access-token", value: "token" }]);
  return {
    cookies,
    nextUrl: {
      pathname,
      search,
      clone() {
        return {
          pathname: this.pathname,
          search: this.search,
        };
      },
    },
  };
}

describe("updateSupabaseSession", () => {
  beforeEach(() => {
    nextMock.mockClear();
    redirectMock.mockClear();
    getClaimsMock.mockReset();
    createServerClientMock.mockImplementation((_url, _key, options) => {
      expect(options.cookieOptions).toMatchObject({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      });
      return {
        auth: {
          getClaims: async () => {
            const response = await getClaimsMock(options.cookies);
            return response;
          },
        },
      };
    });
  });

  it("redireciona usuário sem sessão de /dashboard para /login preservando cookies atualizados", async () => {
    getClaimsMock.mockImplementation(async (cookiesApi) => {
      cookiesApi.setAll(
        [{ name: "sb-refreshed", value: "cleared", options: { path: "/" } }],
        { "cache-control": "no-store" },
      );
      return { data: null, error: null };
    });

    const response = (await updateSupabaseSession(makeRequest("/dashboard", "?month=5") as never)) as unknown as {
      kind: string;
      location: string;
      cookies: ReturnType<typeof createCookieJar>;
    };

    expect(response.kind).toBe("redirect");
    expect(response.location).toBe("/login");
    expect(response.cookies.getAll()).toEqual([
      { name: "sb-refreshed", value: "cleared", options: { path: "/" } },
    ]);
  });

  it("permite acesso a /login, /register e /api/health sem sessão", async () => {
    getClaimsMock.mockResolvedValue({ data: null, error: null });

    const loginRes = (await updateSupabaseSession(makeRequest("/login") as never)) as unknown as { kind: string };
    const registerRes = (await updateSupabaseSession(makeRequest("/register") as never)) as unknown as { kind: string };
    const healthRes = (await updateSupabaseSession(makeRequest("/api/health") as never)) as unknown as { kind: string };

    expect(loginRes.kind).toBe("next");
    expect(registerRes.kind).toBe("next");
    expect(healthRes.kind).toBe("next");
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("permite /forgot-password sem sessão, mas protege /reset-password", async () => {
    getClaimsMock.mockResolvedValue({ data: null, error: null });

    const forgotRes = (await updateSupabaseSession(makeRequest("/forgot-password") as never)) as unknown as { kind: string };
    const resetRes = (await updateSupabaseSession(makeRequest("/reset-password") as never)) as unknown as { kind: string; location: string };

    expect(forgotRes.kind).toBe("next");
    expect(resetRes.kind).toBe("redirect");
    expect(resetRes.location).toBe("/login");
  });

  it("mantém /reset-password acessível para a sessão de recuperação e redireciona /forgot-password logado", async () => {
    getClaimsMock.mockResolvedValue({
      data: { claims: { sub: "user-123" } },
      error: null,
    });

    const resetRes = (await updateSupabaseSession(makeRequest("/reset-password") as never)) as unknown as { kind: string };
    const forgotRes = (await updateSupabaseSession(makeRequest("/forgot-password") as never)) as unknown as { kind: string; location: string };

    expect(resetRes.kind).toBe("next");
    expect(forgotRes.kind).toBe("redirect");
    expect(forgotRes.location).toBe("/dashboard");
  });

  it("redireciona usuário autenticado em /login ou /register para /dashboard", async () => {
    getClaimsMock.mockResolvedValue({
      data: { claims: { sub: "user-123" } },
      error: null,
    });

    const loginRes = (await updateSupabaseSession(makeRequest("/login") as never)) as unknown as {
      kind: string;
      location: string;
    };
    const registerRes = (await updateSupabaseSession(makeRequest("/register") as never)) as unknown as {
      kind: string;
      location: string;
    };

    expect(loginRes.kind).toBe("redirect");
    expect(loginRes.location).toBe("/dashboard");
    expect(registerRes.kind).toBe("redirect");
    expect(registerRes.location).toBe("/dashboard");
  });

  it("permite usuário autenticado em rotas protegidas como /transactions e /das", async () => {
    getClaimsMock.mockResolvedValue({
      data: { claims: { sub: "user-123" } },
      error: null,
    });

    const txRes = (await updateSupabaseSession(makeRequest("/transactions") as never)) as unknown as { kind: string };
    const dasRes = (await updateSupabaseSession(makeRequest("/das") as never)) as unknown as { kind: string };

    expect(txRes.kind).toBe("next");
    expect(dasRes.kind).toBe("next");
  });
});
