
"use client";

import { PanelLeft } from "lucide-react";

import { Button } from "@/presentation/components/ui/button";
import { Separator } from "@/presentation/components/ui/separator";
import { ThemeToggle } from "@/presentation/components/layout/theme-toggle";
import { LogoutButton } from "@/presentation/components/auth/logout-button";

interface HeaderProps {
  title: string;
  description?: string;
  onMenuClick?: () => void;
}

export function Header({
  title,
  description,
  onMenuClick,
}: HeaderProps) {
  return (
    <header className="flex h-16 items-center justify-between border-b px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {onMenuClick && (
          <>
            <Button
              variant="ghost"
              size="icon"
              onClick={onMenuClick}
              aria-label="Abrir menu de navegação"
              className="md:hidden"
            >
              <PanelLeft className="size-5" />
            </Button>

            <Separator orientation="vertical" className="h-6 md:hidden" />
          </>
        )}

        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {title}
          </h1>

          {description && (
            <p className="hidden truncate text-sm text-muted-foreground sm:block">
              {description}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
