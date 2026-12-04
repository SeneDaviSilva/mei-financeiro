import type { ProfileRepository } from "../../domain/identity/repositories/profile.repository";
import { BusinessRuleViolationError } from "../../domain/shared/errors/domain.error";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { DasGuide } from "../../domain/tax-compliance/entities/das-guide.entity";
import type { DasGuideRepository } from "../../domain/tax-compliance/repositories/das-guide.repository";
import type { IClock } from "../ports/clock.port";
import { toDasGuideDto, type DasGuideDto } from "./das.dto";

export interface ListAnnualDasInput {
  readonly year: number;
}

export class ListAnnualDasUseCase {
  private readonly guides: DasGuideRepository;
  private readonly profiles: ProfileRepository;
  private readonly clock: IClock;

  constructor(guides: DasGuideRepository, profiles: ProfileRepository, clock: IClock) {
    this.guides = guides;
    this.profiles = profiles;
    this.clock = clock;
  }

  /**
   * Devolve as 12 guias do ano, de janeiro a dezembro. As que ainda não existem
   * são criadas com o valor mensal do DAS do perfil.
   */
  async execute(input: ListAnnualDasInput): Promise<readonly DasGuideDto[]> {
    // Valida o ano antes de consultar o banco.
    const periods = CompetencePeriod.allOfYear(input.year);

    let guides = await this.guides.findByYear(input.year);
    const existingMonths = new Set(guides.map((guide) => guide.competence.month));
    const missing = periods.filter((period) => !existingMonths.has(period.month));

    if (missing.length > 0) {
      const profile = await this.profiles.find();
      if (!profile) {
        throw new BusinessRuleViolationError(
          "Preencha o perfil do negócio nas configurações para gerar as guias do DAS.",
        );
      }

      await this.guides.addMany(
        missing.map((competence) =>
          DasGuide.create({ competence, amount: profile.monthlyDasAmount }),
        ),
      );

      // Relê o que ficou salvo: se outra requisição criou as mesmas guias ao
      // mesmo tempo, o repositório ignorou as nossas e valem as dela.
      guides = await this.guides.findByYear(input.year);
    }

    const today = this.clock.today();
    return guides.map((guide) => toDasGuideDto(guide, today));
  }
}