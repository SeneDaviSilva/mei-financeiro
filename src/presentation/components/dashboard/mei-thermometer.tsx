
import type { ThermometerDto } from "@/application/financial/financial.dto";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/presentation/components/ui/card";
import { Badge } from "@/presentation/components/ui/badge";
import { Progress } from "@/presentation/components/ui/progress";
import { formatMoney } from "@/presentation/lib/format-money";

interface MeiThermometerProps {
  thermometer: ThermometerDto;
}

const statusConfig = {
  SAFE: {
    label: "Dentro do limite",
    variant: "secondary" as const,
  },
  WARNING: {
    label: "Atenção ao limite",
    variant: "outline" as const,
  },
  EXCEEDED: {
    label: "Limite ultrapassado",
    variant: "destructive" as const,
  },
};

export function MeiThermometer({
  thermometer,
}: MeiThermometerProps) {
  const status = statusConfig[thermometer.status];

  const percentage = thermometer.usageRatio * 100;

  const progressValue = Math.min(
    Math.max(percentage, 0),
    100
  );

  const hasExceededCeiling = thermometer.excessCents > 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle className="text-base">
            Termômetro do MEI
          </CardTitle>

          <CardDescription>
            Acompanhamento do faturamento anual
          </CardDescription>
        </div>

        <Badge variant={status.variant}>
          {status.label}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-end justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              Faturamento acumulado
            </span>

            <span className="text-sm font-semibold tabular-nums">
              {percentage.toLocaleString("pt-BR", {
                maximumFractionDigits: 1,
              })}
              %
            </span>
          </div>

          <Progress value={progressValue} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Receita acumulada
            </p>

            <p className="text-lg font-semibold tabular-nums">
              {formatMoney(
                thermometer.accumulatedRevenueCents
              )}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Teto anual
            </p>

            <p className="text-lg font-semibold tabular-nums">
              {formatMoney(thermometer.ceilingCents)}
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-sm font-medium">
            {hasExceededCeiling
              ? "Valor que ultrapassou o teto"
              : "Valor restante até o teto"}
          </p>

          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatMoney(
              hasExceededCeiling
                ? thermometer.excessCents
                : thermometer.remainingCents
            )}
          </p>

          {thermometer.exceedsTolerance && (
            <p className="mt-2 text-xs text-destructive">
              O excesso ultrapassou a tolerância de 20%,
              o que pode implicar desenquadramento do MEI.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
