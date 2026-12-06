import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../infrastructure/database/supabase/env", () => ({
  getSupabaseEnv: () => ({
    url: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
  }),
}));

import { GET } from "./route";

describe("GET /api/health", () => {
  const originalCronSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    delete process.env.CRON_SECRET;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalCronSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalCronSecret;
    }
  });

  it("retorna 200 ok quando o Supabase responde aos pings somente leitura", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));

    const response = await GET(new Request("http://localhost:3000/api/health"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("valida CRON_SECRET quando a variável estiver configurada", async () => {
    process.env.CRON_SECRET = "segredo-cron";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 200 }),
    );

    const unauthorized = await GET(
      new Request("http://localhost:3000/api/health"),
    );
    expect(unauthorized.status).toBe(401);

    const authorized = await GET(
      new Request("http://localhost:3000/api/health", {
        headers: { authorization: "Bearer segredo-cron" },
      }),
    );
    expect(authorized.status).toBe(200);
  });

  it("retorna 503 quando ocorre falha de comunicação com o Supabase", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));

    const response = await GET(new Request("http://localhost:3000/api/health"));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "error" });
  });
});
