
import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string({ error: "Informe seu e-mail." })
    .trim()
    .max(254, { error: "Informe um e-mail válido." })
    .toLowerCase()
    .email({ error: "Informe um e-mail válido." }),

  // Não removemos espaços da senha, pois eles podem fazer parte dela.
  password: z
    .string({ error: "Informe sua senha." })
    .min(1, { error: "Informe sua senha." })
    .max(128, { error: "Senha inválida." }),
});

export type LoginInput = z.output<typeof loginSchema>;

export interface LoginActionState {
  message: string | null;
  fieldErrors: {
    email?: string;
    password?: string;
  };
}
