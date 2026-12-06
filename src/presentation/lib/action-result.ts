import { DomainError } from "../../domain/shared/errors/domain.error";

export type ActionResult<T = void> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string; readonly code?: string };

const GENERIC_ACTION_ERROR =
  "Não foi possível concluir a operação no momento. Tente novamente.";

export function toActionError(error: unknown): {
  readonly ok: false;
  readonly error: string;
  readonly code?: string;
} {
  if (error instanceof DomainError) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
    };
  }

  return {
    ok: false,
    error: GENERIC_ACTION_ERROR,
  };
}
