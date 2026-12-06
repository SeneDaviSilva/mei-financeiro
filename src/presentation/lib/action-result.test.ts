import { describe, expect, it } from "vitest";
import {
  BusinessRuleViolationError,
  InvalidValueError,
  NotFoundError,
} from "../../domain/shared/errors/domain.error";
import { DatabaseError } from "../../infrastructure/database/supabase/database-error";
import { toActionError } from "./action-result";

describe("toActionError", () => {
  it("preserva mensagem e código para erros de domínio", () => {
    expect(toActionError(new InvalidValueError("Valor inválido."))).toEqual({
      ok: false,
      error: "Valor inválido.",
      code: "INVALID_VALUE",
    });

    expect(
      toActionError(new BusinessRuleViolationError("Configure o perfil antes.")),
    ).toEqual({
      ok: false,
      error: "Configure o perfil antes.",
      code: "BUSINESS_RULE_VIOLATION",
    });

    expect(toActionError(new NotFoundError("Não encontrado."))).toEqual({
      ok: false,
      error: "Não encontrado.",
      code: "NOT_FOUND",
    });
  });

  it("oculta detalhes técnicos de DatabaseError e erros inesperados", () => {
    expect(
      toActionError(new DatabaseError("postgres internal details")),
    ).toEqual({
      ok: false,
      error: "Não foi possível concluir a operação no momento. Tente novamente.",
    });

    expect(toActionError(new Error("ECONNREFUSED"))).toEqual({
      ok: false,
      error: "Não foi possível concluir a operação no momento. Tente novamente.",
    });

    expect(toActionError("unexpected")).toEqual({
      ok: false,
      error: "Não foi possível concluir a operação no momento. Tente novamente.",
    });
  });
});
