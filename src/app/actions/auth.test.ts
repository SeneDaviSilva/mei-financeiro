import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  redirectMock,
  revalidatePathMock,
  signInWithPasswordMock,
  signOutMock,
} = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  revalidatePathMock: vi.fn(),
  signInWithPasswordMock: vi.fn(),
  signOutMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("../../infrastructure/database/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: signInWithPasswordMock,
      signOut: signOutMock,
    },
  })),
}));

import { loginAction, logoutAction } from "./auth";

function buildLoginFormData(email: string, password: string): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  return formData;
}

describe("auth Server Actions", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    revalidatePathMock.mockClear();
    signInWithPasswordMock.mockReset();
    signOutMock.mockReset();
  });

  describe("loginAction", () => {
    it("retorna erros de campo sem chamar o Supabase quando os dados são inválidos", async () => {
      const state = await loginAction(
        { message: null, fieldErrors: {} },
        buildLoginFormData("email-invalido", ""),
      );

      expect(state.message).toBeNull();
      expect(state.fieldErrors.email).toBeDefined();
      expect(state.fieldErrors.password).toBeDefined();
      expect(signInWithPasswordMock).not.toHaveBeenCalled();
    });

    it("retorna mensagem amigável quando o Supabase rejeita as credenciais", async () => {
      signInWithPasswordMock.mockResolvedValue({
        error: { message: "Invalid login credentials" },
      });

      const state = await loginAction(
        { message: null, fieldErrors: {} },
        buildLoginFormData("MEI@Empresa.com ", "senha-errada"),
      );

      expect(signInWithPasswordMock).toHaveBeenCalledWith({
        email: "mei@empresa.com",
        password: "senha-errada",
      });
      expect(state.message).toBe(
        "E-mail ou senha inválidos. Confira seus dados e tente novamente.",
      );
      expect(redirectMock).not.toHaveBeenCalled();
    });

    it("revalida o layout e redireciona para /dashboard quando o login é bem-sucedido", async () => {
      signInWithPasswordMock.mockResolvedValue({ error: null });

      await expect(
        loginAction(
          { message: null, fieldErrors: {} },
          buildLoginFormData("mei@empresa.com", "segredo123"),
        ),
      ).rejects.toThrow("NEXT_REDIRECT:/dashboard");

      expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
      expect(redirectMock).toHaveBeenCalledWith("/dashboard");
    });
  });

  describe("logoutAction", () => {
    it("retorna erro quando signOut falha", async () => {
      signOutMock.mockResolvedValue({ error: { message: "network" } });

      const result = await logoutAction(null, new FormData());

      expect(result).toBe("Não foi possível encerrar a sessão. Tente novamente.");
      expect(redirectMock).not.toHaveBeenCalled();
    });

    it("encerra a sessão, revalida o layout e redireciona para /login", async () => {
      signOutMock.mockResolvedValue({ error: null });

      await expect(logoutAction(null, new FormData())).rejects.toThrow(
        "NEXT_REDIRECT:/login",
      );

      expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
      expect(redirectMock).toHaveBeenCalledWith("/login");
    });
  });
});
