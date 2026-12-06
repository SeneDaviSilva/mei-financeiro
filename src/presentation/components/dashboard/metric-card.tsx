
import type { LucideIcon } from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/presentation/components/ui/card";
import { formatMoney } from "@/presentation/lib/format-money";
import { cn } from "@/presentation/lib/utils";

type MetricCardVariant = "default" | "income" | "expense" | "balance";

interface MetricCardProps {
  title: string;
  amountCents: number;
  icon: LucideIcon;
  description?: string;
  variant?: MetricCardVariant;
}

const iconVariants: Record<MetricCardVariant, string> = {
  default: "bg-muted text-muted-foreground",
  income: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  expense: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  balance: "bg-primary/10 text-primary",
};

export function MetricCard({
  title,
  amountCents,
  icon: Icon,
  description,
  variant = "default",
}: MetricCardProps) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">
          {title}
        </CardTitle>

        <div
          className={cn(
            "rounded-lg p-2",
            iconVariants[variant]
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </div>
      </CardHeader>

      <CardContent>
        <div className="text-2xl font-bold tabular-nums">
          {formatMoney(amountCents)}
        </div>

        {description && (
          <p className="mt-1 text-xs text-muted-foreground">
            {description}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
