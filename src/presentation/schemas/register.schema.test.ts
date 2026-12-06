import { describe, expect, it } from "vitest";
import { registerSchema } from "./register.schema";

describe("registerSchema", () => {
  it("normaliza o e-mail sem alterar a senha quando os dados são válidos", () => {
    const parsed = registerSchema.safeParse({
      email: "  MEI.Teste@Empresa.COM ",
      password: " senha123 ",
      confirmPassword: " senha123 ",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data).toEqual({
      email: "mei.teste@empresa.com",
      password: " senha123 ",
      confirmPassword: " senha123 ",
    });
  });

  it("rejeita e-mail inválido, senha curta ou confirmação diferente", () => {
    const parsed = registerSchema.safeParse({
      email: "invalido",
      password: "123",
      confirmPassword: "456",
    });

    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const fields = parsed.error.issues.map((issue) => issue.path[0]);
    expect(fields).toContain("email");
    expect(fields).toContain("password");
    expect(fields).toContain("confirmPassword");
  });

  it("aponta erro no campo confirmPassword quando as senhas não conferem", () => {
    const parsed = registerSchema.safeParse({
      email: "mei@empresa.com",
      password: "segredo123",
      confirmPassword: "segredo124",
    });

    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.issues[0]?.path[0]).toBe("confirmPassword");
    expect(parsed.error.issues[0]?.message).toBe(
      "As senhas informadas não conferem.",
    );
  });
});
