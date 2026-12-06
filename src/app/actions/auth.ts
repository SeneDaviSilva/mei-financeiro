"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  extractClientIp,
  forgotPasswordEmailLimiter,
  forgotPasswordIpLimiter,
  loginAccountLimiter,
  loginIpLimiter,
  registerIpLimiter,
} from "../../infrastructure/auth/login-rate-limiter";
import { getRequestOrigin } from "../../infrastructure/auth/request-origin";
import { createSupabaseServerClient } from "../../infrastructure/database/supabase/server";
import {
  forgotPasswordSchema,
  type ForgotPasswordActionState,
} from "../../presentation/schemas/forgot-password.schema";
import {
  loginSchema,
  type LoginActionState,
} from "../../presentation/schemas/login.schema";
import {
  registerSchema,
  type RegisterActionState,
} from "../../presentation/schemas/register.schema";
import {
  resetPasswordSchema,
  type ResetPasswordActionState,
} from "../../presentation/schemas/reset-password.schema";

function formatRetryWait(retryAfterSeconds: number): string {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  if (minutes <= 1) {
    return "alguns instantes";
  }
  return `${minutes} minutos`;
}

function isHoneypotTriggered(formData: FormData): boolean {
  const honeypot = formData.get("website");
  return typeof honeypot === "string" && honeypot.trim().length > 0;
}

function mapSignUpErrorMessage(error: {
  code?: string;
  message?: string;
  status?: number;
}): string {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();

  if (
    code === "user_already_exists" ||
    message.includes("already registered") ||
    message.includes("already exists")
  ) {
    return "Este e-mail já está cadastrado. Tente entrar ou recuperar sua senha.";
  }

  if (code === "weak_password" || message.includes("password")) {
    return "A senha informada não atende aos requisitos mínimos de segurança.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    error.status === 429 ||
    message.includes("rate limit")
  ) {
    return "Muitas tentativas de cadastro em sequência. Aguarde alguns instantes e tente novamente.";
  }

  return "Não foi possível concluir o cadastro agora. Confira seus dados e tente novamente.";
}

export async function loginAction(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  if (isHoneypotTriggered(formData)) {
    return {
      message: "Não foi possível validar sua solicitação. Tente novamente.",
      fieldErrors: {},
    };
  }

  const result = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!result.success) {
    const fieldErrors: LoginActionState["fieldErrors"] = {};

    for (const issue of result.error.issues) {
      const field = issue.path[0];

      if (field === "email" || field === "password") {
        fieldErrors[field] ??= issue.message;
      }
    }

    return {
      message: null,
      fieldErrors,
    };
  }

  const clientIp = extractClientIp(await headers());
  const accountKey = `${clientIp}:${result.data.email}`;

  const ipCheck = loginIpLimiter.check(clientIp);
  if (!ipCheck.allowed) {
    return {
      message: `Muitas tentativas de acesso. Por segurança, aguarde ${formatRetryWait(ipCheck.retryAfterSeconds)} antes de tentar novamente.`,
      fieldErrors: {},
    };
  }

  const accountCheck = loginAccountLimiter.check(accountKey);
  if (!accountCheck.allowed) {
    return {
      message: `Muitas tentativas para este e-mail. Por segurança, aguarde ${formatRetryWait(accountCheck.retryAfterSeconds)} antes de tentar novamente.`,
      fieldErrors: {},
    };
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: result.data.email,
    password: result.data.password,
  });

  if (error) {
    loginIpLimiter.recordFailure(clientIp);
    loginAccountLimiter.recordFailure(accountKey);

    if (error.status === 429 || error.code === "over_request_rate_limit") {
      return {
        message:
          "Muitas tentativas de acesso em sequência. Aguarde alguns instantes e tente novamente.",
        fieldErrors: {},
      };
    }

    return {
      message: "E-mail ou senha inválidos. Confira seus dados e tente novamente.",
      fieldErrors: {},
    };
  }

  loginAccountLimiter.reset(accountKey);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function registerAction(
  _previousState: RegisterActionState,
  formData: FormData,
): Promise<RegisterActionState> {
  if (isHoneypotTriggered(formData)) {
    return {
      status: "error",
      message: "Não foi possível validar sua solicitação. Tente novamente.",
      fieldErrors: {},
    };
  }

  const result = registerSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!result.success) {
    const fieldErrors: RegisterActionState["fieldErrors"] = {};

    for (const issue of result.error.issues) {
      const field = issue.path[0];

      if (
        field === "email" ||
        field === "password" ||
        field === "confirmPassword"
      ) {
        fieldErrors[field] ??= issue.message;
      }
    }

    return {
      status: "error",
      message: null,
      fieldErrors,
    };
  }

  const requestHeaders = await headers();
  const clientIp = extractClientIp(requestHeaders);
  const registerCheck = registerIpLimiter.check(clientIp);
  if (!registerCheck.allowed) {
    return {
      status: "error",
      message: `Muitas tentativas de cadastro em sequência. Aguarde ${formatRetryWait(registerCheck.retryAfterSeconds)} antes de tentar novamente.`,
      fieldErrors: {},
    };
  }

  registerIpLimiter.recordFailure(clientIp);

  const supabase = await createSupabaseServerClient();
  const origin = getRequestOrigin(requestHeaders);

  const { data, error } = await supabase.auth.signUp({
    email: result.data.email,
    password: result.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });

  if (error) {
    return {
      status: "error",
      message: mapSignUpErrorMessage(error),
      fieldErrors: {},
    };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/dashboard");
  }

  if (data.user) {
    if (
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return {
        status: "error",
        message:
          "Este e-mail já está cadastrado. Faça login ou verifique sua caixa de entrada.",
        fieldErrors: {},
      };
    }

    return {
      status: "requires_email_confirmation",
      registeredEmail: result.data.email,
      message:
        "Cadastro criado! Confira sua caixa de entrada (e a pasta de spam) para confirmar seu e-mail antes de acessar o sistema.",
      fieldErrors: {},
    };
  }

  return {
    status: "error",
    message:
      "Não foi possível confirmar a criação da conta. Tente novamente em instantes.",
    fieldErrors: {},
  };
}

const FORGOT_PASSWORD_SENT_MESSAGE =
  "Se este e-mail estiver cadastrado, enviaremos um link para redefinir a senha. Confira também a pasta de spam.";

/**
 * Solicita o e-mail de recuperação de senha. A resposta é sempre a mesma,
 * exista ou não conta para o e-mail, para não revelar quem está cadastrado.
 */
export async function forgotPasswordAction(
  _previousState: ForgotPasswordActionState,
  formData: FormData,
): Promise<ForgotPasswordActionState> {
  if (isHoneypotTriggered(formData)) {
    return {
      status: "error",
      message: "Não foi possível validar sua solicitação. Tente novamente.",
      fieldErrors: {},
    };
  }

  const result = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!result.success) {
    return {
      status: "error",
      message: null,
      fieldErrors: {
        email: result.error.issues[0]?.message ?? "Informe um e-mail válido.",
      },
    };
  }

  const requestHeaders = await headers();
  const clientIp = extractClientIp(requestHeaders);

  const ipCheck = forgotPasswordIpLimiter.check(clientIp);
  if (!ipCheck.allowed) {
    return {
      status: "error",
      message: `Muitos pedidos de recuperação em sequência. Aguarde ${formatRetryWait(ipCheck.retryAfterSeconds)} antes de tentar novamente.`,
      fieldErrors: {},
    };
  }
  forgotPasswordIpLimiter.recordFailure(clientIp);

  const sentState: ForgotPasswordActionState = {
    status: "sent",
    message: FORGOT_PASSWORD_SENT_MESSAGE,
    fieldErrors: {},
  };

  // Muitos pedidos para o mesmo e-mail: responde igual, mas não envia de novo.
  const emailCheck = forgotPasswordEmailLimiter.check(result.data.email);
  if (!emailCheck.allowed) {
    return sentState;
  }
  forgotPasswordEmailLimiter.recordFailure(result.data.email);

  const supabase = await createSupabaseServerClient();
  const origin = getRequestOrigin(requestHeaders);

  const { error } = await supabase.auth.resetPasswordForEmail(
    result.data.email,
    { redirectTo: `${origin}/auth/recovery` },
  );

  if (error) {
    if (
      error.code === "over_email_send_rate_limit" ||
      error.status === 429 ||
      (error.message ?? "").toLowerCase().includes("rate limit")
    ) {
      return {
        status: "error",
        message:
          "Limite de envio de e-mails atingido. Aguarde alguns minutos e tente novamente.",
        fieldErrors: {},
      };
    }

    return {
      status: "error",
      message:
        "Não foi possível enviar o e-mail agora. Tente novamente em instantes.",
      fieldErrors: {},
    };
  }

  return sentState;
}

function mapResetPasswordErrorMessage(error: {
  code?: string;
  message?: string;
  name?: string;
  status?: number;
}): string {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();

  if (code === "same_password" || message.includes("different from the old")) {
    return "A nova senha deve ser diferente da senha atual.";
  }

  if (code === "weak_password") {
    return "A senha informada não atende aos requisitos mínimos de segurança.";
  }

  if (
    error.name === "AuthSessionMissingError" ||
    code === "session_not_found" ||
    code === "session_expired" ||
    error.status === 401
  ) {
    return "Seu link de recuperação expirou. Solicite um novo link para continuar.";
  }

  if (error.status === 429 || code === "over_request_rate_limit") {
    return "Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.";
  }

  return "Não foi possível redefinir a senha agora. Tente novamente.";
}

/**
 * Define a nova senha. Exige a sessão temporária criada pelo link do e-mail
 * (`/auth/confirm`). Ao concluir, encerra todas as sessões e volta ao login.
 */
export async function resetPasswordAction(
  _previousState: ResetPasswordActionState,
  formData: FormData,
): Promise<ResetPasswordActionState> {
  const result = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!result.success) {
    const fieldErrors: ResetPasswordActionState["fieldErrors"] = {};

    for (const issue of result.error.issues) {
      const field = issue.path[0];

      if (field === "password" || field === "confirmPassword") {
        fieldErrors[field] ??= issue.message;
      }
    }

    return { status: "error", message: null, fieldErrors };
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.updateUser({
    password: result.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: mapResetPasswordErrorMessage(error),
      fieldErrors: {},
    };
  }

  // Por segurança, invalida a sessão de recuperação e as de outros aparelhos.
  await supabase.auth.signOut({ scope: "global" });

  revalidatePath("/", "layout");
  redirect("/login?senha=redefinida");
}

export async function logoutAction(
  _previousState: string | null,
  _formData: FormData,
): Promise<string | null> {
  void _previousState;
  void _formData;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return "Não foi possível encerrar a sessão. Tente novamente.";
  }

  revalidatePath("/", "layout");
  redirect("/login");
}
