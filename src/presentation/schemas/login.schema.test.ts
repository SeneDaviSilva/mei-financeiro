
import { describe, expect, it } from "vitest";

import { loginSchema } from "./login.schema";

describe("loginSchema", () => {
  it("aceita e-mail válido e normaliza espaços e letras maiúsculas", () => {
    const result = loginSchema.safeParse({
      email: "  TESTE@EXEMPLO.COM  ",
      password: "Senha123",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.email).toBe("teste@exemplo.com");
      expect(result.data.password).toBe("Senha123");
    }
  });

  it("rejeita um e-mail inválido", () => {
    const result = loginSchema.safeParse({
      email: "email-invalido",
      password: "Senha123",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita e-mail vazio", () => {
    const result = loginSchema.safeParse({
      email: "   ",
      password: "Senha123",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita senha vazia", () => {
    const result = loginSchema.safeParse({
      email: "teste@exemplo.com",
      password: "",
    });

    expect(result.success).toBe(false);
  });

  it("preserva os espaços que fazem parte da senha", () => {
    const result = loginSchema.safeParse({
      email: "teste@exemplo.com",
      password: " Senha123 ",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.password).toBe(" Senha123 ");
    }
  });

  it("rejeita e-mail ou senha acima dos limites máximos de payload", () => {
    expect(
      loginSchema.safeParse({
        email: `${"a".repeat(250)}@ex.com`,
        password: "Senha123",
      }).success,
    ).toBe(false);

    expect(
      loginSchema.safeParse({
        email: "teste@exemplo.com",
        password: "a".repeat(129),
      }).success,
    ).toBe(false);
  });
});
