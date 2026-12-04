import { NotFoundError } from "../../domain/shared/errors/domain.error";
import { DasGuide } from "../../domain/tax-compliance/entities/das-guide.entity";
import type { DasGuideRepository } from "../../domain/tax-compliance/repositories/das-guide.repository";

/** Reconstrói a entidade, como o mapper faz ao ler do banco: cada leitura devolve um objeto novo. */
function cloneGuide(guide: DasGuide): DasGuide {
  return DasGuide.restore({
    id: guide.id,
    competence: guide.competence,
    amount: guide.amount,
    dueDate: guide.dueDate,
    paidOn: guide.paidOn,
  });
}

/** Repositório de guias DAS em memória, para testes. Não é código de produção. */
export class InMemoryDasGuideRepository implements DasGuideRepository {
  private readonly items = new Map<string, DasGuide>();

  /** Preenche o repositório direto, sem passar pelos casos de uso. */
  seed(...guides: DasGuide[]): void {
    for (const guide of guides) {
      this.items.set(guide.id, cloneGuide(guide));
    }
  }

  /** Tudo o que está guardado, em ordem cronológica, para conferir nos testes. */
  all(): readonly DasGuide[] {
    return [...this.items.values()]
      .sort((a, b) => a.competence.compareTo(b.competence))
      .map(cloneGuide);
  }

  async findById(id: string): Promise<DasGuide | null> {
    const found = this.items.get(id);
    return found ? cloneGuide(found) : null;
  }

  async findByYear(year: number): Promise<readonly DasGuide[]> {
    return this.all().filter((guide) => guide.competence.year === year);
  }

  /** Como no contrato: guias cuja competência já existe são ignoradas. */
  async addMany(guides: readonly DasGuide[]): Promise<void> {
    for (const guide of guides) {
      const competenceTaken = [...this.items.values()].some((existing) =>
        existing.competence.equals(guide.competence),
      );
      if (!competenceTaken) {
        this.items.set(guide.id, cloneGuide(guide));
      }
    }
  }

  async update(guide: DasGuide): Promise<void> {
    if (!this.items.has(guide.id)) {
      throw new NotFoundError("Guia do DAS não encontrada.");
    }
    this.items.set(guide.id, cloneGuide(guide));
  }
}