"use client";

import { useActionState, useEffect, useId, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Check, Circle, Eye, EyeOff } from "lucide-react";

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
  const [formInstanceKey, setFormInstanceKey] = useState(0);

  useEffect(() => {
    return () => {
      // Reinicia o estado ao sair da rota para evitar tela antiga em cache de navegação.
      setFormInstanceKey((current) => current + 1);
    };
  }, []);

  return <RegisterFormContent key={formInstanceKey} />;
}

function RegisterFormContent() {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState,
  );
  const [passwordValue, setPasswordValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const id = useId();

  function handlePasswordKey(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(event.getModifierState("CapsLock"));
  }

  const passwordRules = [
    { label: "Mínimo de 8 caracteres", met: passwordValue.length >= 8 },
    { label: "Pelo menos uma letra maiúscula", met: /[A-Z]/.test(passwordValue) },
    { label: "Pelo menos uma letra minúscula", met: /[a-z]/.test(passwordValue) },
    { label: "Pelo menos um número", met: /[0-9]/.test(passwordValue) },
  ];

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

          {/* Campo honeypot invisível para conter cadastros automatizados */}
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
            <Label htmlFor={`${id}-password`}>Senha</Label>
            <div className="relative">
              <Input
                id={`${id}-password`}
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Crie uma senha forte"
                autoComplete="new-password"
                maxLength={72}
                required
                className="pr-10"
                value={passwordValue}
                onChange={(event) => setPasswordValue(event.target.value)}
                onKeyDown={handlePasswordKey}
                onKeyUp={handlePasswordKey}
                onBlur={() => setCapsLockOn(false)}
                aria-invalid={Boolean(state.fieldErrors.password)}
                aria-describedby={
                  state.fieldErrors.password ? `${id}-password-error` : undefined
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

            <ul className="space-y-1 pt-1 text-xs text-muted-foreground">
              {passwordRules.map((rule) => (
                <li
                  key={rule.label}
                  className={`flex items-center gap-1.5 ${
                    rule.met ? "text-emerald-600 dark:text-emerald-400" : ""
                  }`}
                >
                  {rule.met ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Circle className="size-3.5" />
                  )}
                  {rule.label}
                </li>
              ))}
            </ul>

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
            <div className="relative">
              <Input
                id={`${id}-confirm-password`}
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Repita a senha"
                autoComplete="new-password"
                maxLength={72}
                required
                className="pr-10"
                onKeyDown={handlePasswordKey}
                onKeyUp={handlePasswordKey}
                onBlur={() => setCapsLockOn(false)}
                aria-invalid={Boolean(state.fieldErrors.confirmPassword)}
                aria-describedby={
                  state.fieldErrors.confirmPassword
                    ? `${id}-confirm-password-error`
                    : undefined
                }
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-0 right-0 h-full px-3 text-muted-foreground hover:bg-transparent"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? "Ocultar confirmação de senha"
                    : "Mostrar confirmação de senha"
                }
              >
                {showConfirmPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </Button>
            </div>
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
