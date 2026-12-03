import { CompanyProfile } from "../../domain/identity/entities/company-profile.entity";
import type { ProfileRepository } from "../../domain/identity/repositories/profile.repository";

/** Reconstrói a entidade, como o mapper faz ao ler do banco. */
function cloneProfile(profile: CompanyProfile): CompanyProfile {
  return CompanyProfile.restore({
    businessName: profile.businessName,
    cnpj: profile.cnpj,
    annualCeiling: profile.annualCeiling,
    monthlyDasAmount: profile.monthlyDasAmount,
  });
}

/** Repositório de perfil em memória, para testes. Não é código de produção. */
export class InMemoryProfileRepository implements ProfileRepository {
  private stored: CompanyProfile | null;

  /** Sem argumento, simula um usuário que ainda não preencheu o perfil. */
  constructor(profile: CompanyProfile | null = null) {
    this.stored = profile ? cloneProfile(profile) : null;
  }

  async find(): Promise<CompanyProfile | null> {
    return this.stored ? cloneProfile(this.stored) : null;
  }

  async save(profile: CompanyProfile): Promise<void> {
    this.stored = cloneProfile(profile);
  }
}