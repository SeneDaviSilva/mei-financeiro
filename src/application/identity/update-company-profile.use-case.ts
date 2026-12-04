import { CompanyProfile } from "../../domain/identity/entities/company-profile.entity";
import type { ProfileRepository } from "../../domain/identity/repositories/profile.repository";
import { Cnpj } from "../../domain/identity/value-objects/cnpj.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import { toCompanyProfileDto, type CompanyProfileDto } from "./identity.dto";

/** Todos os campos são obrigatórios: a gravação substitui o perfil inteiro. */
export interface UpdateCompanyProfileInput {
  readonly businessName: string;
  /** CNPJ com ou sem máscara. `null` significa "sem CNPJ"; texto em branco não é aceito. */
  readonly cnpj: string | null;
  /** Teto anual em centavos, maior que zero. */
  readonly annualCeilingCents: number;
  /** Valor mensal do DAS em centavos, maior que zero. */
  readonly monthlyDasAmountCents: number;
}

export class UpdateCompanyProfileUseCase {
  private readonly profiles: ProfileRepository;

  constructor(profiles: ProfileRepository) {
    this.profiles = profiles;
  }

  /** Cria o perfil do usuário ou atualiza o que já existe. */
  async execute(input: UpdateCompanyProfileInput): Promise<CompanyProfileDto> {
    // O formato do CNPJ e dos valores é validado antes de consultar o banco.
    // Que o teto e o DAS sejam maiores que zero é regra da entidade, aplicada mais adiante.
    const cnpj = input.cnpj === null ? null : Cnpj.of(input.cnpj);
    const annualCeiling = Money.fromCents(input.annualCeilingCents);
    const monthlyDasAmount = Money.fromCents(input.monthlyDasAmountCents);

    const existing = await this.profiles.find();

    if (existing) {
      // As alterações acontecem só em memória. Se alguma falhar, nada foi salvo.
      existing.rename(input.businessName);
      existing.changeCnpj(cnpj);
      existing.changeAnnualCeiling(annualCeiling);
      existing.changeMonthlyDasAmount(monthlyDasAmount);

      await this.profiles.save(existing);
      return toCompanyProfileDto(existing);
    }

    const created = CompanyProfile.create({
      businessName: input.businessName,
      cnpj,
      annualCeiling,
      monthlyDasAmount,
    });

    await this.profiles.save(created);
    return toCompanyProfileDto(created);
  }
}