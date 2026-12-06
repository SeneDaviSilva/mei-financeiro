import { describe, expect, it } from "vitest";
import { registerSchema } from "./register.schema";

describe("registerSchema", () => {
  it("normaliza o e-mail sem alterar a senha quando os requisitos são atendidos", () => {
    const parsed = registerSchema.safeParse({
      email: "  MEI.Teste@Empresa.COM ",
      password: " Senha123 ",
      confirmPassword: " Senha123 ",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data).toEqual({
      email: "mei.teste@empresa.com",
      password: " Senha123 ",
      confirmPassword: " Senha123 ",
    });
  });

  it("rejeita senha sem maiúscula, minúscula, número ou menor que 8 caracteres", () => {
    expect(
      registerSchema.safeParse({
        email: "mei@empresa.com",
        password: "Ab1",
        confirmPassword: "Ab1",
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "mei@empresa.com",
        password: "semmaiuscula1",
        confirmPassword: "semmaiuscula1",
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "mei@empresa.com",
        password: "SEMNUMEROAQUI",
        confirmPassword: "SEMNUMEROAQUI",
      }).success,
    ).toBe(false);
  });

  it("aponta erro no campo confirmPassword quando as senhas não conferem", () => {
    const parsed = registerSchema.safeParse({
      email: "mei@empresa.com",
      password: "Segredo123",
      confirmPassword: "Segredo124",
    });

    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.issues[0]?.path[0]).toBe("confirmPassword");
    expect(parsed.error.issues[0]?.message).toBe(
      "As senhas informadas não conferem.",
    );
  });
});
