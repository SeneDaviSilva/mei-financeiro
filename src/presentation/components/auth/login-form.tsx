"use client";

import { useActionState, useId, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";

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

interface LoginFormProps {
  /** Aviso de sucesso exibido acima do formulário (ex.: senha redefinida). */
  notice?: string;
}

export function LoginForm({ notice }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const id = useId();

  function handlePasswordKey(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(event.getModifierState("CapsLock"));
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <CardTitle className="text-2xl">Organização Financeira MEI</CardTitle>

        <CardDescription>
          Entre com suas credenciais para acessar seu painel financeiro.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form action={formAction} noValidate className="space-y-5">
          {notice && !state.message && (
            <div
              role="status"
              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
            >
              {notice}
            </div>
          )}

          {state.message && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {state.message}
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

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`${id}-password`}>Senha</Label>
              <Link
                href="/forgot-password"
                className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Esqueci minha senha
              </Link>
            </div>

            <div className="relative">
              <Input
                id={`${id}-password`}
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Sua senha"
                autoComplete="current-password"
                maxLength={128}
                required
                className="pr-10"
                onKeyDown={handlePasswordKey}
                onKeyUp={handlePasswordKey}
                onBlur={() => setCapsLockOn(false)}
                aria-invalid={Boolean(state.fieldErrors.password)}
                aria-describedby={
                  state.fieldErrors.password
                    ? `${id}-password-error`
                    : undefined
                }
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-0 right-0 h-full px-3 text-muted-foreground hover:bg-transparent"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </Button>
            </div>

            {capsLockOn && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Caps Lock ativado.
              </p>
            )}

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

          <Button type="submit" className="w-full" disabled={isPending}>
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
