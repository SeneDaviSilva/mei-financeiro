import { InvalidValueError } from "../../shared/errors/domain.error";
import { Money } from "../../shared/value-objects/money.vo";
import { Cnpj } from "../value-objects/cnpj.vo";

const BUSINESS_NAME_MAX_LENGTH = 120;

/** Teto anual do MEI (R$ 81.000,00), vigente em 2026. O usuário pode alterá-lo no perfil. */
export const DEFAULT_ANNUAL_CEILING = Money.fromCents(8_100_000);

export interface CreateCompanyProfileProps {
  readonly businessName: string;
  readonly monthlyDasAmount: Money;
  readonly cnpj?: Cnpj | null;
  readonly annualCeiling?: Money;
}

export interface RestoreCompanyProfileProps {
  readonly businessName: string;
  readonly cnpj: Cnpj | null;
  readonly annualCeiling: Money;
  readonly monthlyDasAmount: Money;
}

/**
 * Perfil do negócio do usuário autenticado. Há um por usuário, então a
 * identidade é o próprio usuário e a entidade não carrega `id`.
 */
export class CompanyProfile {
  private _businessName: string;
  private _cnpj: Cnpj | null;
  private _annualCeiling: Money;
  private _monthlyDasAmount: Money;

  private constructor(props: RestoreCompanyProfileProps) {
    CompanyProfile.assertPositive(props.annualCeiling, "O teto anual deve ser maior que zero.");
    CompanyProfile.assertPositive(
      props.monthlyDasAmount,
      "O valor mensal do DAS deve ser maior que zero.",
    );

    this._businessName = CompanyProfile.normalizeBusinessName(props.businessName);
    this._cnpj = props.cnpj;
    this._annualCeiling = props.annualCeiling;
    this._monthlyDasAmount = props.monthlyDasAmount;
  }

  /** Cria um perfil novo. Sem teto informado, usa o padrão do MEI. */
  static create(props: CreateCompanyProfileProps): CompanyProfile {
    return new CompanyProfile({
      businessName: props.businessName,
      cnpj: props.cnpj ?? null,
      annualCeiling: props.annualCeiling ?? DEFAULT_ANNUAL_CEILING,
      monthlyDasAmount: props.monthlyDasAmount,
    });
  }

  /** Reconstrói um perfil já persistido. Os invariantes são revalidados. */
  static restore(props: RestoreCompanyProfileProps): CompanyProfile {
    return new CompanyProfile(props);
  }

  get businessName(): string {
    return this._businessName;
  }

  /** CNPJ do negócio, ou `null` se o usuário não informou. */
  get cnpj(): Cnpj | null {
    return this._cnpj;
  }

  get annualCeiling(): Money {
    return this._annualCeiling;
  }

  get monthlyDasAmount(): Money {
    return this._monthlyDasAmount;
  }

  rename(businessName: string): void {
    this._businessName = CompanyProfile.normalizeBusinessName(businessName);
  }

  /** Informe `null` para remover o CNPJ. */
  changeCnpj(cnpj: Cnpj | null): void {
    this._cnpj = cnpj;
  }

  changeAnnualCeiling(annualCeiling: Money): void {
    CompanyProfile.assertPositive(annualCeiling, "O teto anual deve ser maior que zero.");
    this._annualCeiling = annualCeiling;
  }

  changeMonthlyDasAmount(monthlyDasAmount: Money): void {
    CompanyProfile.assertPositive(
      monthlyDasAmount,
      "O valor mensal do DAS deve ser maior que zero.",
    );
    this._monthlyDasAmount = monthlyDasAmount;
  }

  private static assertPositive(value: Money, message: string): void {
    if (!value.isPositive()) {
      throw new InvalidValueError(message);
    }
  }

  private static normalizeBusinessName(name: string): string {
    const normalized = name.trim();
    if (normalized.length === 0) {
      throw new InvalidValueError("O nome do negócio é obrigatório.");
    }
    if (normalized.length > BUSINESS_NAME_MAX_LENGTH) {
      throw new InvalidValueError(
        `O nome do negócio deve ter no máximo ${BUSINESS_NAME_MAX_LENGTH} caracteres.`,
      );
    }
    return normalized;
  }
}