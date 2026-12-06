import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "../../../infrastructure/database/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

/**
 * Permite redirecionar apenas para rotas internas da aplicação, bloqueando
 * Open Redirects como `//evil.com`, `/\evil.com` ou `https://...`.
 * Também aceita valores codificados uma vez a mais (ex.: `%2Freset-password`).
 */
export function sanitizeNextPath(
  raw: string | null,
  fallback = "/dashboard",
): string {
  if (!raw) {
    return fallback;
  }

  let candidate = raw;
  if (!candidate.startsWith("/")) {
    try {
      candidate = decodeURIComponent(candidate);
    } catch {
      return fallback;
    }
  }

  if (!candidate.startsWith("/")) {
    return fallback;
  }

  if (
    candidate.startsWith("//") ||
    candidate.startsWith("/\\") ||
    candidate.includes("://")
  ) {
    return fallback;
  }

  return candidate;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const code = searchParams.get("code");
  const defaultNext = rawType === "recovery" ? "/reset-password" : "/dashboard";
  const nextPath = sanitizeNextPath(searchParams.get("next"), defaultNext);

  const redirectTo = request.nextUrl.clone();
  redirectTo.search = "";

  // Link de recuperação de senha inválido/expirado: leva a quem pode pedir outro.
  const isRecoveryFlow =
    rawType === "recovery" || nextPath.startsWith("/reset-password");

  if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });

    if (!error) {
      redirectTo.pathname = nextPath;
      return NextResponse.redirect(redirectTo);
    }
  } else if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      redirectTo.pathname = nextPath;
      return NextResponse.redirect(redirectTo);
    }
  }

  if (isRecoveryFlow) {
    redirectTo.pathname = "/forgot-password";
    redirectTo.search = "?erro=link";
    return NextResponse.redirect(redirectTo);
  }

  redirectTo.pathname = "/login";
  return NextResponse.redirect(redirectTo);
}
