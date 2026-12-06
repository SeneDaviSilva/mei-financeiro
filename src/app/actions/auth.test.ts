import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  redirectMock,
  revalidatePathMock,
  signInWithPasswordMock,
  signUpMock,
  signOutMock,
} = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  revalidatePathMock: vi.fn(),
  signInWithPasswordMock: vi.fn(),
  signUpMock: vi.fn(),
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
      signUp: signUpMock,
      signOut: signOutMock,
    },
  })),
}));

import { loginAction, logoutAction, registerAction } from "./auth";

function buildLoginFormData(email: string, password: string): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  return formData;
}

function buildRegisterFormData(
  email: string,
  password: string,
  confirmPassword: string,
): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  formData.set("confirmPassword", confirmPassword);
  return formData;
}

describe("auth Server Actions", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    revalidatePathMock.mockClear();
    signInWithPasswordMock.mockReset();
    signUpMock.mockReset();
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

  describe("registerAction", () => {
    it("valida campos e confirmação de senha antes de chamar o Supabase", async () => {
      const state = await registerAction(
        { status: "idle", message: null, fieldErrors: {} },
        buildRegisterFormData("invalido", "123456", "diferente"),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors.email).toBeDefined();
      expect(state.fieldErrors.confirmPassword).toBe(
        "As senhas informadas não conferem.",
      );
      expect(signUpMock).not.toHaveBeenCalled();
    });

    it("orienta verificar e-mail quando o Supabase exige confirmação e não cria sessão imediata", async () => {
      signUpMock.mockResolvedValue({
        data: {
          user: { id: "user-1", identities: [{ id: "id-1" }] },
          session: null,
        },
        error: null,
      });

      const state = await registerAction(
        { status: "idle", message: null, fieldErrors: {} },
        buildRegisterFormData("Novo@MEI.com ", "segredo123", "segredo123"),
      );

      expect(signUpMock).toHaveBeenCalledWith({
        email: "novo@mei.com",
        password: "segredo123",
      });
      expect(state.status).toBe("requires_email_confirmation");
      expect(state.registeredEmail).toBe("novo@mei.com");
      expect(state.message).toContain("caixa de entrada");
      expect(redirectMock).not.toHaveBeenCalled();
    });

    it("revalida e redireciona para /dashboard quando o Supabase retorna sessão imediata", async () => {
      signUpMock.mockResolvedValue({
        data: {
          user: { id: "user-1" },
          session: { access_token: "token" },
        },
        error: null,
      });

      await expect(
        registerAction(
          { status: "idle", message: null, fieldErrors: {} },
          buildRegisterFormData("novo@mei.com", "segredo123", "segredo123"),
        ),
      ).rejects.toThrow("NEXT_REDIRECT:/dashboard");

      expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
      expect(redirectMock).toHaveBeenCalledWith("/dashboard");
    });

    it("trata usuário já cadastrado retornado via erro ou identities vazias", async () => {
      signUpMock.mockResolvedValue({
        data: { user: null, session: null },
        error: { code: "user_already_exists", message: "User already registered" },
      });

      const errorState = await registerAction(
        { status: "idle", message: null, fieldErrors: {} },
        buildRegisterFormData("existente@mei.com", "segredo123", "segredo123"),
      );

      expect(errorState.status).toBe("error");
      expect(errorState.message).toContain("já está cadastrado");

      signUpMock.mockResolvedValue({
        data: {
          user: { id: "user-2", identities: [] },
          session: null,
        },
        error: null,
      });

      const dupState = await registerAction(
        { status: "idle", message: null, fieldErrors: {} },
        buildRegisterFormData("existente@mei.com", "segredo123", "segredo123"),
      );

      expect(dupState.status).toBe("error");
      expect(dupState.message).toContain("já está cadastrado");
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
