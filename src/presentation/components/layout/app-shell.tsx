
"use client";

import { useState } from "react";

import { Header } from "@/presentation/components/layout/header";
import { Sidebar } from "@/presentation/components/layout/sidebar";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/presentation/components/ui/sheet";

interface AppShellProps {
  children: React.ReactNode;
  title: string;
  description?: string;
  activeItem?: "dashboard" | "transactions" | "das";
}

export function AppShell({
  children,
  title,
  description,
  activeItem = "dashboard",
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Navegação desktop */}
      <div className="hidden md:flex">
        <Sidebar activeItem={activeItem} />
      </div>

      {/* Navegação mobile */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">
            Menu de navegação
          </SheetTitle>

          <Sidebar
            activeItem={activeItem}
            onNavigate={() => setMenuOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Conteúdo principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={title}
          description={description}
          onMenuClick={() => setMenuOpen(true)}
        />

        <main className="flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
