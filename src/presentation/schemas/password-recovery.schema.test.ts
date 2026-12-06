import { describe, expect, it } from "vitest";

import { forgotPasswordSchema } from "./forgot-password.schema";
import { resetPasswordSchema } from "./reset-password.schema";

describe("forgotPasswordSchema", () => {
  it("normaliza o e-mail", () => {
    const parsed = forgotPasswordSchema.safeParse({
      email: "  MEI@Empresa.COM ",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.email).toBe("mei@empresa.com");
  });

  it("rejeita e-mail inválido ou ausente", () => {
    expect(forgotPasswordSchema.safeParse({ email: "abc" }).success).toBe(
      false,
    );
    expect(forgotPasswordSchema.safeParse({}).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("aceita senha forte confirmada", () => {
    const parsed = resetPasswordSchema.safeParse({
      password: "NovaSenha123",
      confirmPassword: "NovaSenha123",
    });

    expect(parsed.success).toBe(true);
  });

  it("aplica a mesma política de senha do cadastro", () => {
    for (const weak of ["Ab1", "semmaiuscula1", "SEMMINUSCULA1", "SemNumeros"]) {
      expect(
        resetPasswordSchema.safeParse({
          password: weak,
          confirmPassword: weak,
        }).success,
      ).toBe(false);
    }
  });

  it("aponta erro em confirmPassword quando as senhas não conferem", () => {
    const parsed = resetPasswordSchema.safeParse({
      password: "NovaSenha123",
      confirmPassword: "NovaSenha124",
    });

    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.issues[0]?.path[0]).toBe("confirmPassword");
    expect(parsed.error.issues[0]?.message).toBe(
      "As senhas informadas não conferem.",
    );
  });
});
