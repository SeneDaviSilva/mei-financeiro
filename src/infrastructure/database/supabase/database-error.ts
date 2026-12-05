const DEFAULT_DATABASE_ERROR_MESSAGE =
  "Não foi possível concluir a operação no banco de dados.";

/**
 * Erro técnico de persistência. Não estende `DomainError`, pois mensagens,
 * códigos e hints do Postgres/PostgREST nunca devem chegar ao usuário final.
 */
export class DatabaseError extends Error {
  constructor(message = DEFAULT_DATABASE_ERROR_MESSAGE) {
    super(message);
    this.name = "DatabaseError";
  }
}