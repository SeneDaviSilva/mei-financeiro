import { CompanyProfile } from "../../../../domain/identity/entities/company-profile.entity";
import { Cnpj } from "../../../../domain/identity/value-objects/cnpj.vo";
import { Money } from "../../../../domain/shared/value-objects/money.vo";

/** Linha da tabela `company_profiles`, sem as colunas de controle. */
export interface ProfileRow {
  readonly business_name: string;
  /** Os 14 caracteres sem máscara, ou `null` se não informado. */
  readonly cnpj: string | null;
  readonly annual_ceiling_cents: number | string;
  readonly monthly_das_amount_cents: number | string;
}

export const PROFILE_COLUMNS =
  "business_name,cnpj,annual_ceiling_cents,monthly_das_amount_cents";

/** Linha para gravar. Não leva `user_id`: o banco preenche com `auth.uid()`. */
export interface ProfileWriteRow {
  readonly business_name: string;
  readonly cnpj: string | null;
  readonly annual_ceiling_cents: number;
  readonly monthly_das_amount_cents: number;
}

/** O domínio revalida nome, CNPJ (inclusive o dígito verificador) e valores. */
export function toCompanyProfile(row: ProfileRow): CompanyProfile {
  return CompanyProfile.restore({
    businessName: row.business_name,
    cnpj: row.cnpj === null ? null : Cnpj.of(row.cnpj),
    annualCeiling: Money.fromCents(Number(row.annual_ceiling_cents)),
    monthlyDasAmount: Money.fromCents(Number(row.monthly_das_amount_cents)),
  });
}

/** O CNPJ vai para o banco sem máscara, em maiúsculas. */
export function toProfileWriteRow(profile: CompanyProfile): ProfileWriteRow {
  return {
    business_name: profile.businessName,
    cnpj: profile.cnpj?.toRaw() ?? null,
    annual_ceiling_cents: profile.annualCeiling.toCents(),
    monthly_das_amount_cents: profile.monthlyDasAmount.toCents(),
  };
}