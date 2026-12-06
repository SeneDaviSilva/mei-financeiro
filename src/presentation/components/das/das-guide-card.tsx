
"use client";

import type { DasGuideDto } from "@/application/tax-compliance/das.dto";

import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/presentation/components/ui/card";

import { Badge } from "@/presentation/components/ui/badge";
import { Button } from "@/presentation/components/ui/button";
import { formatMoney } from "@/presentation/lib/format-money";

interface DasGuideCardProps {
  guide: DasGuideDto;
  onPaymentChange: (guide: DasGuideDto, paid: boolean) => void;
  isPending?: boolean;
}

const MONTH_LABELS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const statusConfig = {
  PAID: {
    label: "Paga",
    variant: "secondary" as const,
    icon: CheckCircle2,
  },
  PENDING: {
    label: "Pendente",
    variant: "outline" as const,
    icon: Clock3,
  },
  OVERDUE: {
    label: "Vencida",
    variant: "destructive" as const,
    icon: AlertCircle,
  },
} satisfies Record<
  DasGuideDto["status"],
  {
    label: string;
    variant: "secondary" | "outline" | "destructive";
    icon: typeof CheckCircle2;
  }
>;

function formatGuideDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);

  return new Intl.DateTimeFormat("pt-BR").format(
    new Date(year, month - 1, day)
  );
}

export function DasGuideCard({
  guide,
  onPaymentChange,
  isPending = false,
}: DasGuideCardProps) {
  const status = statusConfig[guide.status];
  const StatusIcon = status.icon;

  const isPaid = guide.status === "PAID";

  const monthName = MONTH_LABELS[guide.month - 1];

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle className="text-base">
            {monthName} de {guide.year}
          </CardTitle>

          <p className="text-xs text-muted-foreground">
            Guia DAS
          </p>
        </div>

        <Badge variant={status.variant} className="gap-1">
          <StatusIcon className="size-3" />
          {status.label}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Valor da guia
          </p>

          <p className="text-2xl font-bold tabular-nums">
            {formatMoney(guide.amountCents)}
          </p>
        </div>

        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="size-4" />
              Vencimento
            </span>

            <span className="font-medium tabular-nums">
              {formatGuideDate(guide.dueDate)}
            </span>
          </div>

          {guide.paidOn && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 text-muted-foreground">
                <CheckCircle2 className="size-4" />
                Pagamento
              </span>

              <span className="font-medium tabular-nums">
                {formatGuideDate(guide.paidOn)}
              </span>
            </div>
          )}
        </div>

        <Button
          type="button"
          variant={isPaid ? "outline" : "default"}
          className="w-full"
          disabled={isPending}
          onClick={() => onPaymentChange(guide, !isPaid)}
        >
          {isPending
            ? "Atualizando..."
            : isPaid
              ? "Desmarcar pagamento"
              : "Marcar como paga"}
        </Button>
      </CardContent>
    </Card>
  );
}
