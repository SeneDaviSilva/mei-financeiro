
"use client";

import type { MonthlyTotalsDto } from "@/application/financial/financial.dto";

import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/presentation/components/ui/card";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/presentation/components/ui/chart";

import { formatMoney } from "@/presentation/lib/format-money";

interface MonthlyCashFlowChartProps {
  monthlySeries: readonly MonthlyTotalsDto[];
}

const MONTH_LABELS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

const chartConfig = {
  income: {
    label: "Entradas",
    color: "var(--color-emerald-500)",
  },
  expense: {
    label: "Saídas",
    color: "var(--color-rose-500)",
  },
} satisfies ChartConfig;

const compactCurrencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function MonthlyCashFlowChart({
  monthlySeries,
}: MonthlyCashFlowChartProps) {
  const chartData = monthlySeries.map((item) => ({
    month: MONTH_LABELS[item.month - 1] ?? String(item.month),
    income: item.incomeCents,
    expense: item.expenseCents,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Fluxo de caixa mensal</CardTitle>

        <CardDescription>
          Comparativo entre entradas e saídas ao longo do ano
        </CardDescription>
      </CardHeader>

      <CardContent>
        <ChartContainer
          config={chartConfig}
          className="h-[300px] w-full"
        >
          <BarChart
            accessibilityLayer
            data={chartData}
            margin={{
              top: 12,
              right: 12,
              bottom: 0,
              left: 12,
            }}
          >
            <CartesianGrid vertical={false} />

            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />

            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={75}
              tickFormatter={(value) =>
                compactCurrencyFormatter.format(Number(value) / 100)
              }
            />

            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  formatter={(value) => formatMoney(Number(value))}
                />
              }
            />

            <ChartLegend content={<ChartLegendContent />} />

            <Bar
              dataKey="income"
              fill="var(--color-income)"
              radius={[4, 4, 0, 0]}
            />

            <Bar
              dataKey="expense"
              fill="var(--color-expense)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
