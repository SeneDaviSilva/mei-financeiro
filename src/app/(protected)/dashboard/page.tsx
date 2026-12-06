import { Suspense } from "react";
import {
  CalendarRange,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { DEFAULT_ANNUAL_CEILING_CENTS } from "@/application/identity/identity.dto";
import { requireAuth } from "@/infrastructure/auth/require-auth";
import { makeUseCases } from "@/infrastructure/factories/make-use-cases";
import { CategoryBreakdownChart } from "@/presentation/components/dashboard/category-breakdown-chart";
import { DashboardToolbar } from "@/presentation/components/dashboard/dashboard-toolbar";
import { MeiThermometer } from "@/presentation/components/dashboard/mei-thermometer";
import { MetricCard } from "@/presentation/components/dashboard/metric-card";
import { MonthlyCashFlowChart } from "@/presentation/components/dashboard/monthly-cash-flow-chart";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { Skeleton } from "@/presentation/components/ui/skeleton";
import { formatMoney } from "@/presentation/lib/format-money";
import {
  buildAvailableYears,
  parseMonthParam,
  parseYearParam,
  type RawSearchParams,
} from "@/presentation/lib/period-params";

interface DashboardPageProps {
  searchParams: Promise<RawSearchParams>;
}

const MONTH_NAMES = [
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
] as const;

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex gap-3">
          <Skeleton className="h-14 w-44" />
          <Skeleton className="h-14 w-32" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-36" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Skeleton className="h-96 w-full xl:col-span-2" />
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireAuth();

  const resolvedParams = await searchParams;
  const useCases = await makeUseCases();
  const today = useCases.clock.today();

  const month = parseMonthParam(resolvedParams.month, today.month);
  const year = parseYearParam(resolvedParams.year, today.year);
  const availableYears = buildAvailableYears(today.year, year);

  const [metrics, profile] = await Promise.all([
    useCases.getDashboardMetrics.execute({ month, year }),
    useCases.getCompanyProfile.execute(),
  ]);

  const monthLabel = `${MONTH_NAMES[month - 1]} de ${year}`;

  return (
    <div className="space-y-6">
      <DashboardToolbar
        month={month}
        year={year}
        availableYears={availableYears}
        profile={profile}
      />

      {!profile && (
        <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
          O Termômetro do MEI está usando o teto anual padrão de{" "}
          <span className="font-medium text-foreground">
            {formatMoney(DEFAULT_ANNUAL_CEILING_CENTS)}
          </span>
          . Configure o perfil do seu negócio para personalizar o limite anual e
          gerar as guias mensais do DAS.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Receitas do mês"
          amountCents={metrics.monthTotals.incomeCents}
          icon={TrendingUp}
          description={monthLabel}
          variant="income"
        />

        <MetricCard
          title="Despesas do mês"
          amountCents={metrics.monthTotals.expenseCents}
          icon={TrendingDown}
          description={monthLabel}
          variant="expense"
        />

        <MetricCard
          title="Saldo do mês"
          amountCents={metrics.monthTotals.balanceCents}
          icon={Wallet}
          description="Receitas menos despesas no mês"
          variant="balance"
        />

        <MetricCard
          title={`Saldo de ${year}`}
          amountCents={metrics.yearTotals.balanceCents}
          icon={CalendarRange}
          description={`Entradas: ${formatMoney(metrics.yearTotals.incomeCents)} • Saídas: ${formatMoney(metrics.yearTotals.expenseCents)}`}
          variant="default"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <MonthlyCashFlowChart monthlySeries={metrics.monthlySeries} />
        </div>

        <MeiThermometer thermometer={metrics.thermometer} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CategoryBreakdownChart
          categories={metrics.incomeByCategory}
          title="Receitas por categoria"
          description={`Distribuição de entradas em ${monthLabel}`}
        />

        <CategoryBreakdownChart
          categories={metrics.expenseByCategory}
          title="Despesas por categoria"
          description={`Distribuição de saídas em ${monthLabel}`}
        />
      </div>
    </div>
  );
}

export default function DashboardPage({ searchParams }: DashboardPageProps) {
  return (
    <AppShell
      title="Dashboard"
      description="Visão geral da sua organização financeira."
      activeItem="dashboard"
    >
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}
