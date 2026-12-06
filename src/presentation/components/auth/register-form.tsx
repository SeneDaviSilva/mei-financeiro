"use client";

import { useActionState, useId } from "react";
import Link from "next/link";

import { registerAction } from "@/app/actions/auth";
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
import type { RegisterActionState } from "@/presentation/schemas/register.schema";

const initialState: RegisterActionState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState,
  );

  const id = useId();

  if (state.status === "requires_email_confirmation") {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl">Confirme seu e-mail</CardTitle>
          <CardDescription>
            Falta apenas um passo para ativar sua conta no Organização
            Financeira MEI.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            role="status"
            className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300"
          >
            <p>{state.message}</p>
            {state.registeredEmail && (
              <p className="mt-2 font-medium">{state.registeredEmail}</p>
            )}
          </div>

          <Button asChild className="w-full">
            <Link href="/login">Ir para o login</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <CardTitle className="text-2xl">Criar conta</CardTitle>
        <CardDescription>
          Cadastre-se para organizar receitas, despesas e guias DAS do seu MEI.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form action={formAction} noValidate className="space-y-4">
          {state.message && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {state.message}
            </div>
          )}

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

          <div className="space-y-2">
            <Label htmlFor={`${id}-password`}>Senha</Label>
            <Input
              id={`${id}-password`}
              name="password"
              type="password"
              placeholder="Mínimo de 6 caracteres"
              autoComplete="new-password"
              required
              aria-invalid={Boolean(state.fieldErrors.password)}
              aria-describedby={
                state.fieldErrors.password ? `${id}-password-error` : undefined
              }
            />
            {state.fieldErrors.password && (
              <p
                id={`${id}-password-error`}
                role="alert"
                className="text-sm text-destructive"
              >
                {state.fieldErrors.password}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${id}-confirm-password`}>Confirmar senha</Label>
            <Input
              id={`${id}-confirm-password`}
              name="confirmPassword"
              type="password"
              placeholder="Repita a senha"
              autoComplete="new-password"
              required
              aria-invalid={Boolean(state.fieldErrors.confirmPassword)}
              aria-describedby={
                state.fieldErrors.confirmPassword
                  ? `${id}-confirm-password-error`
                  : undefined
              }
            />
            {state.fieldErrors.confirmPassword && (
              <p
                id={`${id}-confirm-password-error`}
                role="alert"
                className="text-sm text-destructive"
              >
                {state.fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Cadastrando..." : "Criar conta"}
          </Button>
        </form>

        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Já possui conta? Entrar</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
