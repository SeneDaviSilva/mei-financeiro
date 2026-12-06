
"use client";

import type { DasGuideDto } from "@/application/tax-compliance/das.dto";

import { DasGuideCard } from "@/presentation/components/das/das-guide-card";

interface DasGuidesGridProps {
  guides: readonly DasGuideDto[];
  onPaymentChange: (guide: DasGuideDto, paid: boolean) => void;
  pendingGuideId?: string | null;
}

export function DasGuidesGrid({
  guides,
  onPaymentChange,
  pendingGuideId = null,
}: DasGuidesGridProps) {
  const orderedGuides = [...guides].sort(
    (a, b) => a.year - b.year || a.month - b.month
  );

  if (orderedGuides.length === 0) {
    return (
      <div className="flex min-h-48 items-center justify-center rounded-lg border border-dashed p-6">
        <div className="space-y-2 text-center">
          <p className="font-medium">
            Nenhuma guia encontrada
          </p>

          <p className="text-sm text-muted-foreground">
            As guias DAS disponíveis aparecerão aqui.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {orderedGuides.map((guide) => (
        <DasGuideCard
          key={guide.id}
          guide={guide}
          isPending={pendingGuideId === guide.id}
          onPaymentChange={onPaymentChange}
        />
      ))}
    </div>
  );
}
