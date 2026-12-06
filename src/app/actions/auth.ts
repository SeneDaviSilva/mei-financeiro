"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  extractClientIp,
  loginAccountLimiter,
  loginIpLimiter,
  registerIpLimiter,
} from "../../infrastructure/auth/login-rate-limiter";
import { createSupabaseServerClient } from "../../infrastructure/database/supabase/server";
import {
  loginSchema,
  type LoginActionState,
} from "../../presentation/schemas/login.schema";
import {
  registerSchema,
  type RegisterActionState,
} from "../../presentation/schemas/register.schema";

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

  const clientIp = extractClientIp(await headers());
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

  const { data, error } = await supabase.auth.signUp({
    email: result.data.email,
    password: result.data.password,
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
