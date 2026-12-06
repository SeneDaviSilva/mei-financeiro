import { z } from "zod";

import { passwordSchema } from "./register.schema";

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z
      .string({ error: "Confirme sua senha." })
      .min(1, { error: "Confirme sua senha." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "As senhas informadas não conferem.",
  });

export type ResetPasswordInput = z.output<typeof resetPasswordSchema>;

export interface ResetPasswordActionState {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: {
    password?: string;
    confirmPassword?: string;
  };
}
