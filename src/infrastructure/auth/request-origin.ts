const HOST_PATTERN = /^[a-z0-9.-]+(:\d{1,5})?$/i;

/**
 * Descobre a origem pública (protocolo + host) da requisição atual para montar
 * o link de recuperação de senha. O Supabase ainda valida o destino contra a
 * lista de Redirect URLs, então um host forjado não é aceito.
 */
export function getRequestOrigin(headersList: {
  get(name: string): string | null;
}): string {
  const rawHost = (
    headersList.get("x-forwarded-host") ??
    headersList.get("host") ??
    ""
  )
    .split(",")[0]
    ?.trim();

  const host = rawHost && HOST_PATTERN.test(rawHost) ? rawHost : "localhost:3000";

  const forwardedProto = headersList
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const protocol =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : isLocal
        ? "http"
        : "https";

  return `${protocol}://${host}`;
}
