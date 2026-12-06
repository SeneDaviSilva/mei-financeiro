
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "./env";

export async function updateSupabaseSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url, publishableKey } = getSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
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
  await supabase.auth.getClaims();

  return supabaseResponse;
}
