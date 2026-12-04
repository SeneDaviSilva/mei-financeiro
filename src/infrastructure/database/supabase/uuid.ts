const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Confere se o texto tem o formato de um UUID. Os repositórios usam isto antes
 * de consultar por id: um id malformado vira "não encontrado" em vez de um erro
 * do Postgres (`invalid input syntax for type uuid`).
 */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}