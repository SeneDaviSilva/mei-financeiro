
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseCookieOptions } from "./cookie-options";
import { getSupabaseEnv } from "./env";

function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/api/health" ||
    pathname.startsWith("/auth/")
  );
}

function redirectWithCookies(
  request: NextRequest,
  pathname: string,
  sourceResponse: NextResponse,
): NextResponse {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = pathname;
  redirectUrl.search = "";

  const redirectResponse = NextResponse.redirect(redirectUrl);

  for (const cookie of sourceResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }

  return redirectResponse;
}

export async function updateSupabaseSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url, publishableKey } = getSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookieOptions: getSupabaseCookieOptions(),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },

      setAll(cookiesToSet, headers) {
        // Atualiza os cookies disponíveis para os componentes do servidor.
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        // Cria a resposta que será enviada ao navegador.
        supabaseResponse = NextResponse.next({
          request,
        });

        // Persiste os cookies atualizados no navegador.
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });

        // Evita que respostas contendo sessões sejam armazenadas em cache.
        Object.entries(headers).forEach(([name, value]) => {
          supabaseResponse.headers.set(name, value);
        });
      },
    },
  });

  // Deve ser chamado imediatamente após a criação do cliente.
  // Também permite renovar tokens próximos do vencimento.
  const { data, error } = await supabase.auth.getClaims();

  const userId = data?.claims?.sub;
  const isAuthenticated = !error && typeof userId === "string" && userId.length > 0;
  const { pathname } = request.nextUrl;

  if (!isAuthenticated && !isPublicPath(pathname)) {
    return redirectWithCookies(request, "/login", supabaseResponse);
  }

  if (
    isAuthenticated &&
    (pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/forgot-password")
  ) {
    return redirectWithCookies(request, "/dashboard", supabaseResponse);
  }

  return supabaseResponse;
}
