
"use client";

import type { CategoryTotalDto } from "@/application/financial/financial.dto";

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
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/presentation/components/ui/chart";

import { formatMoney } from "@/presentation/lib/format-money";

interface CategoryBreakdownChartProps {
  categories: readonly CategoryTotalDto[];
  title: string;
  description?: string;
}

const chartConfig = {
  total: {
    label: "Valor",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

const compactCurrencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function CategoryBreakdownChart({
  categories,
  title,
  description,
}: CategoryBreakdownChartProps) {
  const chartData = categories.map((category) => ({
    category: category.categoryName,
    total: category.totalCents,
  }));

  const chartHeight = Math.max(categories.length * 48, 180);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>

        {description && (
          <CardDescription>{description}</CardDescription>
        )}
      </CardHeader>

      <CardContent>
        {categories.length === 0 ? (
          <div className="flex h-44 items-center justify-center">
            <p className="text-sm text-muted-foreground">
              Nenhuma movimentação registrada neste período.
            </p>
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="w-full"
            style={{ height: `${chartHeight}px` }}
          >
            <BarChart
              accessibilityLayer
              data={chartData}
              layout="vertical"
              margin={{
                top: 8,
                right: 16,
                bottom: 8,
                left: 8,
              }}
            >
              <CartesianGrid horizontal={false} />

              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tickFormatter={(value) =>
                  compactCurrencyFormatter.format(
                    Number(value) / 100
                  )
                }
              />

              <YAxis
                type="category"
                dataKey="category"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                width={110}
                tickFormatter={(value) => {
                  const name = String(value);

                  return name.length > 16
                    ? `${name.slice(0, 15)}…`
                    : name;
                }}
              />

              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    formatter={(value) => formatMoney(Number(value))}
                  />
                }
              />

              <Bar
                dataKey="total"
                fill="var(--color-total)"
                radius={4}
                barSize={24}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
