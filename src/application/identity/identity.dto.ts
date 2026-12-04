import {
  DEFAULT_ANNUAL_CEILING,
  type CompanyProfile,
} from "../../domain/identity/entities/company-profile.entity";

/**
 * Teto anual padrão do MEI, em centavos. A tela usa este valor para preencher o
 * formulário de um perfil novo, sem precisar conhecer o domínio.
 */
export const DEFAULT_ANNUAL_CEILING_CENTS = DEFAULT_ANNUAL_CEILING.toCents();

/*
 * Contrato de saída do contexto identity. Dados simples (texto e números), sem
 * classes do domínio. Dinheiro vai em centavos.
 */
export interface CompanyProfileDto {
  readonly businessName: string;
  /** CNPJ com máscara (ex.: "11.222.333/0001-81"), ou `null` se não informado. */
  readonly cnpj: string | null;
  readonly annualCeilingCents: number;
  readonly monthlyDasAmountCents: number;
}

export function toCompanyProfileDto(profile: CompanyProfile): CompanyProfileDto {
  return {
    businessName: profile.businessName,
    cnpj: profile.cnpj?.toMasked() ?? null,
    annualCeilingCents: profile.annualCeiling.toCents(),
    monthlyDasAmountCents: profile.monthlyDasAmount.toCents(),
  };
}