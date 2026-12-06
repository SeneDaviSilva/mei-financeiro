"use client";

import { useActionState, useEffect, useId, useState } from "react";
import Link from "next/link";

import { forgotPasswordAction } from "@/app/actions/auth";
import { Button } from "@/presentation/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import type { ForgotPasswordActionState } from "@/presentation/schemas/forgot-password.schema";

const initialState: ForgotPasswordActionState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

interface ForgotPasswordFormProps {
  /** Mensagem exibida quando o link do e-mail era inválido ou expirou. */
  notice?: string;
}

export function ForgotPasswordForm({ notice }: ForgotPasswordFormProps) {
  const [formInstanceKey, setFormInstanceKey] = useState(0);

  useEffect(() => {
    return () => {
      // Reinicia o estado ao sair da rota (inclusive quando o Next.js mantém
      // o segmento em cache via Activity), para voltar sempre com o formulário limpo.
      setFormInstanceKey((current) => current + 1);
    };
  }, []);

  return (
    <ForgotPasswordFormContent
      key={formInstanceKey}
      notice={notice}
      onReset={() => setFormInstanceKey((current) => current + 1)}
    />
  );
}

interface ForgotPasswordFormContentProps extends ForgotPasswordFormProps {
  onReset: () => void;
}

function ForgotPasswordFormContent({
  notice,
  onReset,
}: ForgotPasswordFormContentProps) {
  const [state, formAction, isPending] = useActionState(
    forgotPasswordAction,
    initialState,
  );

  const id = useId();

  if (state.status === "sent") {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl">Verifique seu e-mail</CardTitle>
          <CardDescription>
            Enviamos as instruções para redefinir sua senha.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            role="status"
            className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300"
          >
            {state.message}
          </div>

          <Button asChild className="w-full">
            <Link href="/login">Voltar para o login</Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onReset}
          >
            Enviar para outro e-mail
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <CardTitle className="text-2xl">Esqueci minha senha</CardTitle>
        <CardDescription>
          Informe o e-mail da sua conta e enviaremos um link para criar uma
          nova senha.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form action={formAction} noValidate className="space-y-4">
          {(state.message || notice) && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {state.message ?? notice}
            </div>
          )}

          {/* Campo honeypot invisível para conter envios automatizados */}
          <div className="sr-only" aria-hidden="true">
            <Label htmlFor={`${id}-website`}>Website</Label>
            <input
              id={`${id}-website`}
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${id}-email`}>E-mail</Label>
            <Input
              id={`${id}-email`}
              name="email"
              type="email"
              placeholder="seu@email.com"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              aria-invalid={Boolean(state.fieldErrors.email)}
              aria-describedby={
                state.fieldErrors.email ? `${id}-email-error` : undefined
              }
            />
            {state.fieldErrors.email && (
              <p
                id={`${id}-email-error`}
                role="alert"
                className="text-sm text-destructive"
              >
                {state.fieldErrors.email}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Enviando..." : "Enviar link de recuperação"}
          </Button>
        </form>

        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Voltar para o login</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
