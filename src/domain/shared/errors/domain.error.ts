/**
 * Base de todos os erros de negócio. As camadas externas tratam um
 * `DomainError` (previsível, com mensagem segura para o usuário) de forma
 * diferente de uma falha inesperada.
 */
export abstract class DomainError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Um valor viola o invariante de um Value Object ou de uma Entidade. */
export class InvalidValueError extends DomainError {
  readonly code = "INVALID_VALUE";
}

/** Uma operação viola uma regra de negócio, mesmo com valores válidos isoladamente. */
export class BusinessRuleViolationError extends DomainError {
  readonly code = "BUSINESS_RULE_VIOLATION";
}

/**
 * O recurso pedido não existe ou não pertence ao usuário. Os dois casos usam o
 * mesmo erro para não revelar a existência de dados de outros usuários.
 */
export class NotFoundError extends DomainError {
  readonly code = "NOT_FOUND";
}