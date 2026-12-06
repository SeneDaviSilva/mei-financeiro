
"use client";

import { useActionState } from "react";
import { LogOut } from "lucide-react";

import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/presentation/components/ui/button";

export function LogoutButton() {
  const [error, formAction, isPending] = useActionState(
    logoutAction,
    null,
  );

  return (
    <div className="flex items-center gap-2">
      <form action={formAction}>
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          disabled={isPending}
          aria-label="Encerrar sessão"
        >
          <LogOut className="size-4" />
          {isPending ? "Saindo..." : "Sair"}
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
