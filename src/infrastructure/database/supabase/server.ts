import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getSupabaseCookieOptions } from "./cookie-options";
import { getSupabaseEnv } from "./env";

export async function createSupabaseServerClient() {
  await io();
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnv();

  return createServerClient(url, publishableKey, {
    cookieOptions: getSupabaseCookieOptions(),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado a partir de um Server Component: gravar cookie não é permitido
          // aqui. A renovação da sessão é responsabilidade do Proxy (src/proxy.ts).
        }
      },
    },
  });
}