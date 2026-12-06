"use client";

import { useActionState, useId, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Check, Circle, Eye, EyeOff } from "lucide-react";

import { resetPasswordAction } from "@/app/actions/auth";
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
import type { ResetPasswordActionState } from "@/presentation/schemas/reset-password.schema";

const initialState: ResetPasswordActionState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export function ResetPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    resetPasswordAction,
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

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <CardTitle className="text-2xl">Criar nova senha</CardTitle>
        <CardDescription>
          Escolha uma senha forte para voltar a acessar sua conta.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form action={formAction} noValidate className="space-y-4">
          {state.message && (
            <div
              role="alert"
              className="space-y-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <p>{state.message}</p>
              {state.message.includes("expirou") && (
                <Link
                  href="/forgot-password"
                  className="font-medium underline underline-offset-4"
                >
                  Solicitar novo link
                </Link>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`${id}-password`}>Nova senha</Label>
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
            <Label htmlFor={`${id}-confirm-password`}>Confirmar nova senha</Label>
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
            {isPending ? "Salvando..." : "Redefinir senha"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
