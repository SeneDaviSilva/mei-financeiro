
"use client";

import { useActionState, useId } from "react";
import Link from "next/link";

import { loginAction } from "@/app/actions/auth";
import type { LoginActionState } from "@/presentation/schemas/login.schema";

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

const initialState: LoginActionState = {
  message: null,
  fieldErrors: {},
};

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );

  const id = useId();

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <CardTitle className="text-2xl">
          Organização Financeira MEI
        </CardTitle>

        <CardDescription>
          Entre com suas credenciais para acessar seu painel financeiro.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form
          action={formAction}
          noValidate
          className="space-y-5"
        >
          {state.message && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {state.message}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`${id}-email`}>
              E-mail
            </Label>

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
                state.fieldErrors.email
                  ? `${id}-email-error`
                  : undefined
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
            <Label htmlFor={`${id}-password`}>
              Senha
            </Label>

            <Input
              id={`${id}-password`}
              name="password"
              type="password"
              placeholder="Sua senha"
              autoComplete="current-password"
              required
              aria-invalid={Boolean(state.fieldErrors.password)}
              aria-describedby={
                state.fieldErrors.password
                  ? `${id}-password-error`
                  : undefined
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

          <Button
            type="submit"
            className="w-full"
            disabled={isPending}
          >
            {isPending ? "Entrando..." : "Entrar"}
          </Button>
        </form>

        <Button asChild variant="outline" className="w-full">
          <Link href="/register">Criar conta</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
