
"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  FileText,
  LayoutDashboard,
  Wallet,
} from "lucide-react";

import { cn } from "@/presentation/lib/utils";
import { Separator } from "@/presentation/components/ui/separator";

interface SidebarProps {
  activeItem?: "dashboard" | "transactions" | "das";
  onNavigate?: () => void;
}

const navigationItems = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    key: "dashboard",
  },
  {
    label: "Lançamentos",
    href: "/transactions",
    icon: ArrowLeftRight,
    key: "transactions",
  },
  {
    label: "Guias DAS",
    href: "/das",
    icon: FileText,
    key: "das",
  },
] as const;

export function Sidebar({
  activeItem = "dashboard",
  onNavigate,
}: SidebarProps) {
  return (
    <aside className="flex h-full w-64 flex-col border-r bg-background">
      <div className="flex h-16 items-center gap-3 px-6">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Wallet className="size-5" />
        </div>

        <div>
          <p className="font-semibold tracking-tight">
            MEI Financeiro
          </p>
          <p className="text-xs text-muted-foreground">
            Controle financeiro
          </p>
        </div>
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 px-3 py-5">
        <p className="mb-3 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Menu principal
        </p>

        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeItem === item.key;

          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4">
        <Separator className="mb-4" />
        <p className="text-xs text-muted-foreground">
          Organização Financeira
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Gestão financeira para MEI
        </p>
      </div>
    </aside>
  );
}
