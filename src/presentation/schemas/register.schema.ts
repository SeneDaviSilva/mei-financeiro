import { z } from "zod";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72;

export const registerSchema = z
  .object({
    email: z
      .string({ error: "Informe seu e-mail." })
      .trim()
      .max(254, { error: "Informe um e-mail válido." })
      .toLowerCase()
      .email({ error: "Informe um e-mail válido." }),

    // Não removemos espaços da senha, pois eles podem fazer parte dela.
    password: z
      .string({ error: "Informe sua senha." })
      .min(PASSWORD_MIN_LENGTH, {
        error: `A senha deve ter no mínimo ${PASSWORD_MIN_LENGTH} caracteres.`,
      })
      .max(PASSWORD_MAX_LENGTH, {
        error: `A senha deve ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
      })
      .regex(/[a-z]/, {
        error: "A senha deve conter pelo menos uma letra minúscula.",
      })
      .regex(/[A-Z]/, {
        error: "A senha deve conter pelo menos uma letra maiúscula.",
      })
      .regex(/[0-9]/, {
        error: "A senha deve conter pelo menos um número.",
      }),

    confirmPassword: z
      .string({ error: "Confirme sua senha." })
      .min(1, { error: "Confirme sua senha." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "As senhas informadas não conferem.",
  });

export type RegisterInput = z.output<typeof registerSchema>;

export interface RegisterActionState {
  status: "idle" | "error" | "requires_email_confirmation";
  message: string | null;
  registeredEmail?: string;
  fieldErrors: {
    email?: string;
    password?: string;
    confirmPassword?: string;
  };
}
