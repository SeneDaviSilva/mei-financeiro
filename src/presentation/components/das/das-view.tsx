"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Settings2 } from "lucide-react";

import type { CompanyProfileDto } from "@/application/identity/identity.dto";
import type { DasGuideDto } from "@/application/tax-compliance/das.dto";
import { toggleDasPaymentAction } from "@/app/actions/das";
import { DasGuidesGrid } from "@/presentation/components/das/das-guides-grid";
import { CompanyProfileDialog } from "@/presentation/components/profile/company-profile-dialog";
import { Button } from "@/presentation/components/ui/button";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { Label } from "@/presentation/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";

interface DasViewProps {
  year: number;
  availableYears: readonly number[];
  guides: readonly DasGuideDto[];
  profile: CompanyProfileDto | null;
  missingProfileMessage: string | null;
}

export function DasView({
  year,
  availableYears,
  guides,
  profile,
  missingProfileMessage,
}: DasViewProps) {
  const router = useRouter();
  const [isNavigating, startNavigateTransition] = useTransition();

  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [pendingGuideId, setPendingGuideId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const paidCount = guides.filter((guide) => guide.status === "PAID").length;
  const pendingCount = guides.filter(
    (guide) => guide.status === "PENDING",
  ).length;
  const overdueCount = guides.filter(
    (guide) => guide.status === "OVERDUE",
  ).length;

  function handleYearChange(nextYear: number) {
    setActionError(null);
    startNavigateTransition(() => {
      router.push(`/das?year=${nextYear}`);
    });
  }

  async function handlePaymentChange(guide: DasGuideDto, paid: boolean) {
    setPendingGuideId(guide.id);
    setActionError(null);

    const result = await toggleDasPaymentAction({
      id: guide.id,
      paid,
    });

    setPendingGuideId(null);

    if (!result.ok) {
      setActionError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full space-y-2 sm:w-48">
          <Label htmlFor="das-year-select">Ano de competência</Label>
          <Select
            value={String(year)}
            onValueChange={(value) => handleYearChange(Number(value))}
          >
            <SelectTrigger id="das-year-select" className="w-full">
              <SelectValue placeholder="Selecione o ano" />
            </SelectTrigger>

            <SelectContent>
              {availableYears.map((availableYear) => (
                <SelectItem key={availableYear} value={String(availableYear)}>
                  {availableYear}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isNavigating && (
            <p className="text-xs text-muted-foreground">Carregando ano…</p>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => setProfileDialogOpen(true)}
        >
          <Settings2 className="size-4" />
          {profile ? "Editar perfil MEI" : "Configurar perfil MEI"}
        </Button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {actionError}
        </div>
      )}

      {missingProfileMessage ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center space-y-4 py-10 text-center">
            <div className="max-w-md space-y-2">
              <h2 className="text-lg font-semibold">
                Configure o perfil do seu negócio
              </h2>

              <p className="text-sm text-muted-foreground">
                {missingProfileMessage}
              </p>
            </div>

            <Button type="button" onClick={() => setProfileDialogOpen(true)}>
              <Settings2 className="size-4" />
              Configurar perfil do MEI
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Guias pagas</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {paidCount}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Guias pendentes</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {pendingCount}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Guias vencidas</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {overdueCount}
                </p>
              </CardContent>
            </Card>
          </div>

          <DasGuidesGrid
            guides={guides}
            pendingGuideId={pendingGuideId}
            onPaymentChange={handlePaymentChange}
          />
        </>
      )}

      <CompanyProfileDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        profile={profile}
      />
    </div>
  );
}
