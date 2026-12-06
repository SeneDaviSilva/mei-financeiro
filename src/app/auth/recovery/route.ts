import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "../../../infrastructure/database/supabase/server";

/**
 * Callback exclusivo de recuperação de senha (sem query params no redirectTo
 * para evitar perda ou dupla codificação do destino no Supabase).
 * Sempre leva para /reset-password em caso de sucesso, ou volta para
 * /forgot-password?erro=link quando o token é inválido ou expirou.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");

  const redirectTo = request.nextUrl.clone();
  redirectTo.search = "";

  if (tokenHash) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({
      type: "recovery",
      token_hash: tokenHash,
    });

    if (!error) {
      redirectTo.pathname = "/reset-password";
      return NextResponse.redirect(redirectTo);
    }
  } else if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      redirectTo.pathname = "/reset-password";
      return NextResponse.redirect(redirectTo);
    }
  }

  redirectTo.pathname = "/forgot-password";
  redirectTo.search = "?erro=link";
  return NextResponse.redirect(redirectTo);
}
