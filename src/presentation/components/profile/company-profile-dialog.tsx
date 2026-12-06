"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  DEFAULT_ANNUAL_CEILING_CENTS,
  type CompanyProfileDto,
} from "@/application/identity/identity.dto";
import { updateCompanyProfileAction } from "@/app/actions/profile";
import { Button } from "@/presentation/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/ui/dialog";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  formatNumericCnpjMask,
  getCnpjCheckDigitSuggestion,
  sanitizeMoneyInput,
} from "@/presentation/lib/input-masks";
import { profileSchema } from "@/presentation/schemas/profile.schema";

interface CompanyProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: CompanyProfileDto | null;
}

function centsToInputValue(cents: number): string {
  const reais = Math.floor(cents / 100);
  const centavos = String(cents % 100).padStart(2, "0");
  return `${reais},${centavos}`;
}

export function CompanyProfileDialog({
  open,
  onOpenChange,
  profile,
}: CompanyProfileDialogProps) {
  const formKey = profile
    ? `${profile.businessName}:${profile.cnpj ?? ""}:${profile.annualCeilingCents}:${profile.monthlyDasAmountCents}`
    : "new-profile";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {profile ? "Editar perfil do MEI" : "Configurar perfil do MEI"}
          </DialogTitle>
          <DialogDescription>
            Informe os dados da sua empresa para gerar as guias mensais do DAS,
            exportar o livro-caixa e acompanhar o teto anual.
          </DialogDescription>
        </DialogHeader>

        <CompanyProfileForm
          key={formKey}
          profile={profile}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function CompanyProfileForm({
  profile,
  onClose,
}: {
  profile: CompanyProfileDto | null;
  onClose: () => void;
}) {
  const router = useRouter();

  const [businessName, setBusinessName] = useState(profile?.businessName ?? "");
  const [cnpj, setCnpj] = useState(
    profile?.cnpj ? formatNumericCnpjMask(profile.cnpj) : "",
  );
  const [annualCeiling, setAnnualCeiling] = useState(
    centsToInputValue(
      profile?.annualCeilingCents ?? DEFAULT_ANNUAL_CEILING_CENTS,
    ),
  );
  const [monthlyDasAmount, setMonthlyDasAmount] = useState(
    profile ? centsToInputValue(profile.monthlyDasAmountCents) : "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const cnpjSuggestion = getCnpjCheckDigitSuggestion(cnpj);

  function clearFieldError(field: string) {
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const validation = profileSchema.safeParse({
      businessName,
      cnpj,
      annualCeiling,
      monthlyDasAmount,
    });

    if (!validation.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const field = String(issue.path[0] ?? "form");
        nextErrors[field] ??= issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const result = await updateCompanyProfileAction({
      businessName,
      cnpj,
      annualCeiling,
      monthlyDasAmount,
    });

    setIsSubmitting(false);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    onClose();
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {serverError}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="profile-business-name">Nome do negócio</Label>
        <Input
          id="profile-business-name"
          type="text"
          placeholder="Ex.: Oficina do Davi MEI"
          maxLength={120}
          value={businessName}
          onChange={(event) => {
            setBusinessName(event.target.value);
            clearFieldError("businessName");
          }}
          aria-invalid={Boolean(errors.businessName)}
        />
        {errors.businessName && (
          <p role="alert" className="text-sm text-destructive">
            {errors.businessName}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="profile-cnpj">CNPJ (opcional)</Label>
        <Input
          id="profile-cnpj"
          type="text"
          inputMode="numeric"
          maxLength={18}
          placeholder="00.000.000/0001-91"
          value={cnpj}
          onChange={(event) => {
            setCnpj(formatNumericCnpjMask(event.target.value));
            clearFieldError("cnpj");
          }}
          aria-invalid={Boolean(errors.cnpj)}
        />
        <p className="text-xs text-muted-foreground">
          Apenas números (14 dígitos). A máscara 00.000.000/0001-00 é aplicada
          automaticamente.
        </p>

        {errors.cnpj && (
          <p role="alert" className="text-sm text-destructive">
            {errors.cnpj}
          </p>
        )}

        {cnpjSuggestion && (
          <div className="flex flex-col gap-2 rounded-md border bg-muted/50 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground">
              Os 2 últimos números são dígitos verificadores da Receita Federal.
              Para esta numeração, o formato válido é{" "}
              <strong className="text-foreground">{cnpjSuggestion}</strong> (ou
              deixe em branco).
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => {
                setCnpj(cnpjSuggestion);
                clearFieldError("cnpj");
              }}
            >
              Usar {cnpjSuggestion}
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="profile-annual-ceiling">Teto anual MEI (R$)</Label>
          <Input
            id="profile-annual-ceiling"
            type="text"
            inputMode="decimal"
            placeholder="81000,00"
            value={annualCeiling}
            onChange={(event) => {
              setAnnualCeiling(sanitizeMoneyInput(event.target.value));
              clearFieldError("annualCeiling");
            }}
            aria-invalid={Boolean(errors.annualCeiling)}
          />
          {errors.annualCeiling && (
            <p role="alert" className="text-sm text-destructive">
              {errors.annualCeiling}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="profile-monthly-das">Valor mensal do DAS (R$)</Label>
          <Input
            id="profile-monthly-das"
            type="text"
            inputMode="decimal"
            placeholder="Ex.: 75,90"
            value={monthlyDasAmount}
            onChange={(event) => {
              setMonthlyDasAmount(sanitizeMoneyInput(event.target.value));
              clearFieldError("monthlyDasAmount");
            }}
            aria-invalid={Boolean(errors.monthlyDasAmount)}
          />
          {errors.monthlyDasAmount && (
            <p role="alert" className="text-sm text-destructive">
              {errors.monthlyDasAmount}
            </p>
          )}
        </div>
      </div>

      <p className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
        Alterar o valor mensal do DAS vale apenas para guias que ainda serão
        geradas e não modifica o valor das guias já criadas.
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={onClose}
        >
          Cancelar
        </Button>

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Salvando..." : "Salvar perfil"}
        </Button>
      </div>
    </form>
  );
}
