import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgotPasswordEmailLimiter,
  forgotPasswordIpLimiter,
  loginAccountLimiter,
  loginIpLimiter,
  registerIpLimiter,
} from "../../infrastructure/auth/login-rate-limiter";

const {
  redirectMock,
  revalidatePathMock,
  headersMock,
  signInWithPasswordMock,
  signUpMock,
  signOutMock,
  resetPasswordForEmailMock,
  updateUserMock,
} = vi.hoisted(() => ({
  redirectMock: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  revalidatePathMock: vi.fn(),
  headersMock: vi.fn(
    async () => new Headers({ "x-forwarded-for": "203.0.113.10" }),
  ),
  signInWithPasswordMock: vi.fn(),
  signUpMock: vi.fn(),
  signOutMock: vi.fn(),
  resetPasswordForEmailMock: vi.fn(),
  updateUserMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("../../infrastructure/database/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: signInWithPasswordMock,
      signUp: signUpMock,
      signOut: signOutMock,
      resetPasswordForEmail: resetPasswordForEmailMock,
      updateUser: updateUserMock,
    },
  })),
}));

import {
  forgotPasswordAction,
  loginAction,
  logoutAction,
  registerAction,
  resetPasswordAction,
} from "./auth";

function buildLoginFormData(
  email: string,
  password: string,
  website = "",
): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  if (website) {
    formData.set("website", website);
  }
  return formData;
}

function buildRegisterFormData(
  email: string,
  password: string,
  confirmPassword: string,
  website = "",
): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  formData.set("confirmPassword", confirmPassword);
  if (website) {
    formData.set("website", website);
  }
  return formData;
}

describe("auth Server Actions", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    revalidatePathMock.mockClear();
    headersMock.mockResolvedValue(
      new Headers({ "x-forwarded-for": "203.0.113.10" }),
    );
    signInWithPasswordMock.mockReset();
    signUpMock.mockReset();
    signOutMock.mockReset();
    resetPasswordForEmailMock.mockReset();
    updateUserMock.mockReset();
    loginAccountLimiter.clear();
    loginIpLimiter.clear();
    registerIpLimiter.clear();
    forgotPasswordIpLimiter.clear();
    forgotPasswordEmailLimiter.clear();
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

    it("bloqueia silenciosamente submissões com campo honeypot preenchido", async () => {
      const state = await loginAction(
        { message: null, fieldErrors: {} },
        buildLoginFormData("mei@empresa.com", "Segredo123", "https://bot.spam"),
      );

      expect(state.message).toContain("Não foi possível validar");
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

    it("bloqueia tentativas após 5 falhas consecutivas na mesma conta/IP", async () => {
      signInWithPasswordMock.mockResolvedValue({
        error: { message: "Invalid login credentials" },
      });

      for (let i = 0; i < 5; i += 1) {
        await loginAction(
          { message: null, fieldErrors: {} },
          buildLoginFormData("mei@empresa.com", "errada"),
        );
      }

      signInWithPasswordMock.mockClear();

      const blockedState = await loginAction(
        { message: null, fieldErrors: {} },
        buildLoginFormData("mei@empresa.com", "Segredo123"),
      );

      expect(blockedState.message).toContain("Muitas tentativas");
      expect(signInWithPasswordMock).not.toHaveBeenCalled();
    });

    it("revalida o layout, limpa bloqueios da conta e redireciona para /dashboard no login válido", async () => {
      signInWithPasswordMock.mockResolvedValueOnce({
        error: { message: "Invalid login credentials" },
      });
      await loginAction(
        { message: null, fieldErrors: {} },
        buildLoginFormData("mei@empresa.com", "errada"),
      );

      signInWithPasswordMock.mockResolvedValueOnce({ error: null });

      await expect(
        loginAction(
          { message: null, fieldErrors: {} },
          buildLoginFormData("mei@empresa.com", "Segredo123"),
        ),
      ).rejects.toThrow("NEXT_REDIRECT:/dashboard");

      expect(
        loginAccountLimiter.check("203.0.113.10:mei@empresa.com").allowed,
      ).toBe(true);
      expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
      expect(redirectMock).toHaveBeenCalledWith("/dashboard");
    });
  });

  describe("registerAction", () => {
    it("valida campos, requisitos de senha e confirmação antes de chamar o Supabase", async () => {
      const state = await registerAction(
        { status: "idle", message: null, fieldErrors: {} },
        buildRegisterFormData("invalido", "Segredo123", "diferente"),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors.email).toBeDefined();
      expect(state.fieldErrors.confirmPassword).toBe(
        "As senhas informadas não conferem.",
      );
      expect(signUpMock).not.toHaveBeenCalled();
    });

    it("bloqueia cadastros automatizados quando honeypot está preenchido", async () => {
      const state = await registerAction(
        { status: "idle", message: null, fieldErrors: {} },
        buildRegisterFormData(
          "novo@mei.com",
          "Segredo123",
          "Segredo123",
          "spam-field",
        ),
      );

      expect(state.status).toBe("error");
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
        buildRegisterFormData("Novo@MEI.com ", "Segredo123", "Segredo123"),
      );

      expect(signUpMock).toHaveBeenCalledWith({
        email: "novo@mei.com",
        password: "Segredo123",
        options: {
          emailRedirectTo: "http://localhost:3000/auth/confirm",
        },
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
          buildRegisterFormData("novo@mei.com", "Segredo123", "Segredo123"),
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
        buildRegisterFormData("existente@mei.com", "Segredo123", "Segredo123"),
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
        buildRegisterFormData("existente@mei.com", "Segredo123", "Segredo123"),
      );

      expect(dupState.status).toBe("error");
      expect(dupState.message).toContain("já está cadastrado");
    });
  });

  describe("forgotPasswordAction", () => {
    const idle = { status: "idle" as const, message: null, fieldErrors: {} };

    function buildForgotFormData(email: string, website = ""): FormData {
      const formData = new FormData();
      formData.set("email", email);
      if (website) {
        formData.set("website", website);
      }
      return formData;
    }

    it("valida o e-mail sem chamar o Supabase", async () => {
      const state = await forgotPasswordAction(
        idle,
        buildForgotFormData("invalido"),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors.email).toBeDefined();
      expect(resetPasswordForEmailMock).not.toHaveBeenCalled();
    });

    it("bloqueia envios com honeypot preenchido", async () => {
      const state = await forgotPasswordAction(
        idle,
        buildForgotFormData("mei@empresa.com", "spam"),
      );

      expect(state.status).toBe("error");
      expect(resetPasswordForEmailMock).not.toHaveBeenCalled();
    });

    it("envia o link com redirectTo para /auth/recovery e responde de forma neutra", async () => {
      headersMock.mockResolvedValue(
        new Headers({
          "x-forwarded-for": "203.0.113.10",
          "x-forwarded-host": "mei-financ.vercel.app",
          "x-forwarded-proto": "https",
        }),
      );
      resetPasswordForEmailMock.mockResolvedValue({ data: {}, error: null });

      const state = await forgotPasswordAction(
        idle,
        buildForgotFormData(" MEI@Empresa.com "),
      );

      expect(resetPasswordForEmailMock).toHaveBeenCalledWith("mei@empresa.com", {
        redirectTo: "https://mei-financ.vercel.app/auth/recovery",
      });
      expect(state.status).toBe("sent");
      expect(state.message).toContain("Se este e-mail estiver cadastrado");
    });

    it("não envia novamente para o mesmo e-mail após 3 pedidos, mas responde igual", async () => {
      resetPasswordForEmailMock.mockResolvedValue({ data: {}, error: null });

      for (let i = 0; i < 3; i += 1) {
        await forgotPasswordAction(idle, buildForgotFormData("mei@empresa.com"));
      }
      resetPasswordForEmailMock.mockClear();

      const state = await forgotPasswordAction(
        idle,
        buildForgotFormData("mei@empresa.com"),
      );

      expect(state.status).toBe("sent");
      expect(resetPasswordForEmailMock).not.toHaveBeenCalled();
    });

    it("limita pedidos por IP", async () => {
      resetPasswordForEmailMock.mockResolvedValue({ data: {}, error: null });

      for (let i = 0; i < 5; i += 1) {
        await forgotPasswordAction(
          idle,
          buildForgotFormData(`mei${i}@empresa.com`),
        );
      }

      const state = await forgotPasswordAction(
        idle,
        buildForgotFormData("outro@empresa.com"),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("Muitos pedidos");
    });

    it("informa limite de envio de e-mails do Supabase", async () => {
      resetPasswordForEmailMock.mockResolvedValue({
        data: null,
        error: { code: "over_email_send_rate_limit", status: 429, message: "x" },
      });

      const state = await forgotPasswordAction(
        idle,
        buildForgotFormData("mei@empresa.com"),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("Limite de envio");
    });

    it("mostra erro genérico quando o envio falha por outro motivo", async () => {
      resetPasswordForEmailMock.mockResolvedValue({
        data: null,
        error: { message: "smtp down", status: 500 },
      });

      const state = await forgotPasswordAction(
        idle,
        buildForgotFormData("mei@empresa.com"),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("Não foi possível enviar");
    });
  });

  describe("resetPasswordAction", () => {
    const idle = { status: "idle" as const, message: null, fieldErrors: {} };

    function buildResetFormData(password: string, confirm: string): FormData {
      const formData = new FormData();
      formData.set("password", password);
      formData.set("confirmPassword", confirm);
      return formData;
    }

    it("valida a política de senha sem chamar o Supabase", async () => {
      const state = await resetPasswordAction(
        idle,
        buildResetFormData("fraca", "diferente"),
      );

      expect(state.status).toBe("error");
      expect(state.fieldErrors.password).toBeDefined();
      expect(updateUserMock).not.toHaveBeenCalled();
    });

    it("atualiza a senha, encerra todas as sessões e redireciona ao login", async () => {
      updateUserMock.mockResolvedValue({ data: {}, error: null });
      signOutMock.mockResolvedValue({ error: null });

      await expect(
        resetPasswordAction(idle, buildResetFormData("NovaSenha123", "NovaSenha123")),
      ).rejects.toThrow("NEXT_REDIRECT:/login?senha=redefinida");

      expect(updateUserMock).toHaveBeenCalledWith({ password: "NovaSenha123" });
      expect(signOutMock).toHaveBeenCalledWith({ scope: "global" });
      expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
    });

    it("explica quando a nova senha é igual à atual", async () => {
      updateUserMock.mockResolvedValue({
        data: null,
        error: { code: "same_password", message: "x" },
      });

      const state = await resetPasswordAction(
        idle,
        buildResetFormData("NovaSenha123", "NovaSenha123"),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("diferente da senha atual");
      expect(signOutMock).not.toHaveBeenCalled();
    });

    it("orienta pedir novo link quando a sessão de recuperação expirou", async () => {
      updateUserMock.mockResolvedValue({
        data: null,
        error: { name: "AuthSessionMissingError", message: "x", status: 401 },
      });

      const state = await resetPasswordAction(
        idle,
        buildResetFormData("NovaSenha123", "NovaSenha123"),
      );

      expect(state.status).toBe("error");
      expect(state.message).toContain("expirou");
      expect(redirectMock).not.toHaveBeenCalled();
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
