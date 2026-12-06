import { Suspense } from "react";

import { requireAuth } from "@/infrastructure/auth/require-auth";
import { makeUseCases } from "@/infrastructure/factories/make-use-cases";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { TransactionsView } from "@/presentation/components/transactions/transactions-view";
import { Skeleton } from "@/presentation/components/ui/skeleton";
import {
  buildAvailableYears,
  parseCategoryIdParam,
  parseOptionalMonthParam,
  parseOptionalYearParam,
  parseTransactionTypeParam,
  type RawSearchParams,
} from "@/presentation/lib/period-params";

interface TransactionsPageProps {
  searchParams: Promise<RawSearchParams>;
}

function TransactionsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between gap-4">
        <Skeleton className="h-5 w-52" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-40" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>

      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

async function TransactionsContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireAuth();

  const resolvedParams = await searchParams;
  const useCases = await makeUseCases();
  const today = useCases.clock.today();

  const [categories, profile] = await Promise.all([
    useCases.listCategories.execute(),
    useCases.getCompanyProfile.execute(),
  ]);

  const month = parseOptionalMonthParam(resolvedParams.month);
  const parsedYear = parseOptionalYearParam(resolvedParams.year);
  const year = month !== undefined ? (parsedYear ?? today.year) : parsedYear;
  const type = parseTransactionTypeParam(resolvedParams.type);
  const categoryId = parseCategoryIdParam(
    resolvedParams.categoryId,
    categories,
    type,
  );

  const [transactions, metrics] = await Promise.all([
    useCases.listTransactions.execute({
      month,
      year,
      type,
      categoryId,
    }),
    month !== undefined && year !== undefined
      ? useCases.getDashboardMetrics.execute({ month, year })
      : Promise.resolve(null),
  ]);

  const activeMonthsInYear = metrics
    ? metrics.monthlySeries
        .filter((entry) => entry.incomeCents > 0 || entry.expenseCents > 0)
        .map((entry) => entry.month)
    : [];

  const availableYears = buildAvailableYears(today.year, year);

  return (
    <TransactionsView
      month={month}
      year={year}
      todayIso={today.toISO()}
      type={type}
      categoryId={categoryId}
      transactions={transactions}
      categories={categories}
      availableYears={availableYears}
      activeMonthsInYear={activeMonthsInYear}
      hasCompanyProfile={profile !== null}
    />
  );
}

export default function TransactionsPage({
  searchParams,
}: TransactionsPageProps) {
  return (
    <AppShell
      title="Lançamentos"
      description="Registre, filtre e acompanhe suas receitas e despesas."
      activeItem="transactions"
    >
      <Suspense fallback={<TransactionsSkeleton />}>
        <TransactionsContent searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}
