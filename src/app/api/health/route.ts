import { NextResponse } from "next/server";
import { getSupabaseEnv } from "../../../infrastructure/database/supabase/env";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { status: "unauthorized" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  try {
    const { url, publishableKey } = getSupabaseEnv();
    const headers = { apikey: publishableKey };

    const [authRes, restRes] = await Promise.all([
      fetch(`${url}/auth/v1/health`, { headers, cache: "no-store" }),
      fetch(`${url}/rest/v1/`, { headers, cache: "no-store" }),
    ]);

    if (!authRes.ok && !restRes.ok) {
      return NextResponse.json(
        { status: "degraded" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      { status: "ok" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "error" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
