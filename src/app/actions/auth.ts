
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../infrastructure/database/supabase/server";
import {
  loginSchema,
  type LoginActionState,
} from "../../presentation/schemas/login.schema";

export async function loginAction(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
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

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: result.data.email,
    password: result.data.password,
  });

  if (error) {
    return {
      message: "E-mail ou senha inválidos. Confira seus dados e tente novamente.",
      fieldErrors: {},
    };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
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