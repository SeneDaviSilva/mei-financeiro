import { NotFoundError } from "../../domain/shared/errors/domain.error";
import type { DasGuideRepository } from "../../domain/tax-compliance/repositories/das-guide.repository";
import type { IClock } from "../ports/clock.port";
import { toDasGuideDto, type DasGuideDto } from "./das.dto";

export interface ToggleDasPaymentInput {
  readonly id: string;
  /**
   * Estado desejado: `true` marca a guia como paga hoje; `false` desfaz o
   * pagamento. Pedir o estado que a guia já tem não altera nada.
   */
  readonly paid: boolean;
}

export class ToggleDasPaymentUseCase {
  private readonly guides: DasGuideRepository;
  private readonly clock: IClock;

  constructor(guides: DasGuideRepository, clock: IClock) {
    this.guides = guides;
    this.clock = clock;
  }

  async execute(input: ToggleDasPaymentInput): Promise<DasGuideDto> {
    const guide = await this.guides.findById(input.id);
    if (!guide) {
      throw new NotFoundError("Guia do DAS não encontrada.");
    }

    const today = this.clock.today();

    // Só grava quando o estado muda. Assim, um duplo clique ou uma aba
    // desatualizada não desfaz nem refaz um pagamento por engano.
    if (guide.isPaid() !== input.paid) {
      if (input.paid) {
        guide.markAsPaid(today);
      } else {
        guide.markAsUnpaid();
      }
      await this.guides.update(guide);
    }

    return toDasGuideDto(guide, today);
  }
}