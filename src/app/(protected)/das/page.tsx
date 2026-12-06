import { Suspense } from "react";

import type { DasGuideDto } from "@/application/tax-compliance/das.dto";
import { BusinessRuleViolationError } from "@/domain/shared/errors/domain.error";
import { requireAuth } from "@/infrastructure/auth/require-auth";
import { makeUseCases } from "@/infrastructure/factories/make-use-cases";
import { DasView } from "@/presentation/components/das/das-view";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { Skeleton } from "@/presentation/components/ui/skeleton";
import {
  buildAvailableYears,
  parseYearParam,
  type RawSearchParams,
} from "@/presentation/lib/period-params";

interface DasPageProps {
  searchParams: Promise<RawSearchParams>;
}

function DasSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Skeleton className="h-14 w-48" />
        <Skeleton className="h-9 w-44" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}

async function DasContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireAuth();

  const resolvedParams = await searchParams;
  const useCases = await makeUseCases();
  const today = useCases.clock.today();

  const year = parseYearParam(resolvedParams.year, today.year);
  const availableYears = buildAvailableYears(today.year, year);

  const profile = await useCases.getCompanyProfile.execute();

  let guides: readonly DasGuideDto[] = [];
  let missingProfileMessage: string | null = null;

  try {
    guides = await useCases.listAnnualDas.execute({ year });
  } catch (error) {
    if (error instanceof BusinessRuleViolationError) {
      missingProfileMessage = error.message;
    } else {
      throw error;
    }
  }

  return (
    <DasView
      year={year}
      availableYears={availableYears}
      guides={guides}
      profile={profile}
      missingProfileMessage={missingProfileMessage}
    />
  );
}

export default function DasPage({ searchParams }: DasPageProps) {
  return (
    <AppShell
      title="Guias DAS"
      description="Acompanhe os vencimentos e pagamentos mensais do DAS MEI."
      activeItem="das"
    >
      <Suspense fallback={<DasSkeleton />}>
        <DasContent searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}
