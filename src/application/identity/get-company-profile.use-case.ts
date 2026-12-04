import type { ProfileRepository } from "../../domain/identity/repositories/profile.repository";
import { toCompanyProfileDto, type CompanyProfileDto } from "./identity.dto";

export class GetCompanyProfileUseCase {
  private readonly profiles: ProfileRepository;

  constructor(profiles: ProfileRepository) {
    this.profiles = profiles;
  }

  /** Perfil do usuário, ou `null` se ele ainda não o preencheu. */
  async execute(): Promise<CompanyProfileDto | null> {
    const profile = await this.profiles.find();
    return profile ? toCompanyProfileDto(profile) : null;
  }
}