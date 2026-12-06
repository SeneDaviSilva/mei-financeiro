"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, FileText, Settings2 } from "lucide-react";

import type { CompanyProfileDto } from "@/application/identity/identity.dto";
import { CompanyProfileDialog } from "@/presentation/components/profile/company-profile-dialog";
import { Button } from "@/presentation/components/ui/button";
import { Label } from "@/presentation/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";

interface DashboardToolbarProps {
  month: number;
  year: number;
  availableYears: readonly number[];
  profile: CompanyProfileDto | null;
}

const MONTHS = [
  { value: 1, label: "Janeiro" },
  { value: 2, label: "Fevereiro" },
  { value: 3, label: "Março" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Maio" },
  { value: 6, label: "Junho" },
  { value: 7, label: "Julho" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Setembro" },
  { value: 10, label: "Outubro" },
  { value: 11, label: "Novembro" },
  { value: 12, label: "Dezembro" },
] as const;

export function DashboardToolbar({
  month,
  year,
  availableYears,
  profile,
}: DashboardToolbarProps) {
  const router = useRouter();
  const [isNavigating, startNavigateTransition] = useTransition();
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);

  function navigateToPeriod(nextMonth: number, nextYear: number) {
    startNavigateTransition(() => {
      router.push(`/dashboard?month=${nextMonth}&year=${nextYear}`);
    });
  }

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-end lg:gap-3">
          <div className="w-full space-y-1.5 sm:w-44">
            <Label htmlFor="dashboard-month">Mês</Label>
            <Select
              value={String(month)}
              onValueChange={(value) => navigateToPeriod(Number(value), year)}
            >
              <SelectTrigger id="dashboard-month" className="w-full">
                <SelectValue placeholder="Selecione o mês" />
              </SelectTrigger>

              <SelectContent>
                {MONTHS.map((item) => (
                  <SelectItem key={item.value} value={String(item.value)}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full space-y-1.5 sm:w-32">
            <Label htmlFor="dashboard-year">Ano</Label>
            <Select
              value={String(year)}
              onValueChange={(value) => navigateToPeriod(month, Number(value))}
            >
              <SelectTrigger id="dashboard-year" className="w-full">
                <SelectValue placeholder="Ano" />
              </SelectTrigger>

              <SelectContent>
                {availableYears.map((availableYear) => (
                  <SelectItem
                    key={availableYear}
                    value={String(availableYear)}
                  >
                    {availableYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isNavigating && (
            <p className="text-xs text-muted-foreground lg:pb-2">
              Atualizando período…
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/transactions?month=${month}&year=${year}`}>
              <ArrowLeftRight className="size-4" />
              Lançamentos
            </Link>
          </Button>

          <Button asChild variant="outline" size="sm">
            <Link href={`/das?year=${year}`}>
              <FileText className="size-4" />
              Guias DAS
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setProfileDialogOpen(true)}
          >
            <Settings2 className="size-4" />
            {profile ? "Perfil MEI" : "Configurar perfil MEI"}
          </Button>
        </div>
      </div>

      <CompanyProfileDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        profile={profile}
      />
    </>
  );
}
