export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface SupabaseCookieOptions {
  readonly path: string;
  readonly sameSite: "lax";
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly maxAge: number;
}

/**
 * Opções endurecidas para cookies de sessão no servidor:
 * - `httpOnly: true` impede leitura via `document.cookie` (mitigação de XSS).
 * - `sameSite: "lax"` reduz risco de CSRF preservando links externos.
 * - `secure: true` em produção garante envio apenas sobre HTTPS.
 * - `maxAge` reduzido para 7 dias em vez dos 400 dias padrão.
 */
export function getSupabaseCookieOptions(
  isProduction = process.env.NODE_ENV === "production",
): SupabaseCookieOptions {
  return {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: isProduction,
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
