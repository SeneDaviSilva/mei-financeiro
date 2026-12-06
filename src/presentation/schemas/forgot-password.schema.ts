import { z } from "zod";

export const forgotPasswordSchema = z.object({
  email: z
    .string({ error: "Informe seu e-mail." })
    .trim()
    .max(254, { error: "Informe um e-mail válido." })
    .toLowerCase()
    .email({ error: "Informe um e-mail válido." }),
});

export type ForgotPasswordInput = z.output<typeof forgotPasswordSchema>;

export interface ForgotPasswordActionState {
  status: "idle" | "error" | "sent";
  message: string | null;
  fieldErrors: {
    email?: string;
  };
}
