import { describe, expect, it } from "vitest";
import type { CompanyProfile } from "../../domain/identity/entities/company-profile.entity";
import {
  BusinessRuleViolationError,
  InvalidValueError,
} from "../../domain/shared/errors/domain.error";
import { Money } from "../../domain/shared/value-objects/money.vo";
import type { DasGuide } from "../../domain/tax-compliance/entities/das-guide.entity";
import { dasGuide } from "../testing/das-fixtures";
import { FixedClock } from "../testing/fixed-clock";
import { makeProfile } from "../testing/fixtures";
import { InMemoryDasGuideRepository } from "../testing/in-memory-das-guide.repository";
import { InMemoryProfileRepository } from "../testing/in-memory-profile.repository";
import { ListAnnualDasUseCase } from "./list-annual-das.use-case";

function setup(options: {
  profile?: CompanyProfile | null;
  today?: string;
  guides?: InMemoryDasGuideRepository;
} = {}) {
  const guides = options.guides ?? new InMemoryDasGuideRepository();
  const profile = options.profile === undefined ? makeProfile() : options.profile;
  const useCase = new ListAnnualDasUseCase(
    guides,
    new InMemoryProfileRepository(profile),
    new FixedClock(options.today ?? "2026-12-15"),
  );
  return { guides, useCase };
}

describe("ListAnnualDasUseCase", () => {
  describe("quando não existe nenhuma guia", () => {
    it("cria e devolve as 12 guias do ano, de janeiro a dezembro", async () => {
      const { guides, useCase } = setup();

      const result = await useCase.execute({ year: 2026 });

      expect(result.map((guide) => guide.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      expect(result.every((guide) => guide.year === 2026)).toBe(true);
      expect(new Set(result.map((guide) => guide.id)).size).toBe(12);
      expect(guides.all()).toHaveLength(12);
    });

    it("usa o valor mensal do DAS do perfil", async () => {
      const profile = makeProfile({ monthlyDasAmount: Money.fromCents(8_500) });
      const { useCase } = setup({ profile });

      const result = await useCase.execute({ year: 2026 });

      expect(result.every((guide) => guide.amountCents === 8_500)).toBe(true);
    });

    it("cria as guias pendentes, com o vencimento no dia 20 do mês seguinte", async () => {
      const { useCase } = setup();

      const result = await useCase.execute({ year: 2026 });

      expect(result[0].dueDate).toBe("2026-02-20");
      expect(result[10].dueDate).toBe("2026-12-20");
      expect(result[11].dueDate).toBe("2027-01-20");
      expect(result.every((guide) => guide.paidOn === null)).toBe(true);
    });
  });

  describe("status na data de hoje", () => {
    it("guias com vencimento anterior a hoje estão vencidas e as demais, pendentes", async () => {
      // Hoje é 15/12/2026: as de janeiro a outubro venceram (a de outubro, em 20/11).
      const { useCase } = setup({ today: "2026-12-15" });

      const result = await useCase.execute({ year: 2026 });

      expect(result.slice(0, 10).every((guide) => guide.status === "OVERDUE")).toBe(true);
      expect(result[10].status).toBe("PENDING");
      expect(result[11].status).toBe("PENDING");
    });

    it("no dia do vencimento a guia ainda está pendente", async () => {
      const { useCase } = setup({ today: "2026-12-20" });
      const result = await useCase.execute({ year: 2026 });
      expect(result[10].status).toBe("PENDING");
    });

    it("no dia seguinte ao vencimento a guia está vencida", async () => {
      const { useCase } = setup({ today: "2026-12-21" });
      const result = await useCase.execute({ year: 2026 });
      expect(result[10].status).toBe("OVERDUE");
    });
  });

  describe("quando já existem algumas guias", () => {
    it("cria só as que faltam e preserva as existentes", async () => {
      const guides = new InMemoryDasGuideRepository();
      guides.seed(
        dasGuide("jan", 1, 2026, { amountCents: 6_000, paidOn: "2026-02-10" }),
        dasGuide("jun", 6, 2026, { amountCents: 6_500 }),
      );
      const { useCase } = setup({ guides });

      const result = await useCase.execute({ year: 2026 });

      expect(result).toHaveLength(12);
      expect(guides.all()).toHaveLength(12);

      expect(result[0]).toEqual({
        id: "jan",
        month: 1,
        year: 2026,
        amountCents: 6_000,
        dueDate: "2026-02-20",
        status: "PAID",
        paidOn: "2026-02-10",
      });
      expect(result[5].id).toBe("jun");
      expect(result[5].amountCents).toBe(6_500);
      // As outras 10 foram criadas agora, com o valor do perfil.
      expect(result.filter((guide) => guide.amountCents === 7_000)).toHaveLength(10);
    });

    it("não mexe nas guias de outros anos", async () => {
      const guides = new InMemoryDasGuideRepository();
      guides.seed(dasGuide("dez-2025", 12, 2025));
      const { useCase } = setup({ guides });

      const result = await useCase.execute({ year: 2026 });

      expect(result).toHaveLength(12);
      expect(result.every((guide) => guide.year === 2026)).toBe(true);
      expect(guides.all()).toHaveLength(13);
    });
  });

  describe("quando as 12 guias já existem", () => {
    function seedFullYear(): InMemoryDasGuideRepository {
      const guides = new InMemoryDasGuideRepository();
      for (let month = 1; month <= 12; month++) {
        guides.seed(dasGuide(`g-${month}`, month, 2026));
      }
      return guides;
    }

    it("devolve as existentes sem criar nenhuma", async () => {
      const guides = seedFullYear();
      const { useCase } = setup({ guides });

      const result = await useCase.execute({ year: 2026 });

      expect(result.map((guide) => guide.id)).toEqual([
        "g-1", "g-2", "g-3", "g-4", "g-5", "g-6", "g-7", "g-8", "g-9", "g-10", "g-11", "g-12",
      ]);
      expect(guides.all()).toHaveLength(12);
    });

    it("funciona mesmo sem perfil, porque não precisa do valor do DAS", async () => {
      const { useCase } = setup({ guides: seedFullYear(), profile: null });

      const result = await useCase.execute({ year: 2026 });

      expect(result).toHaveLength(12);
    });
  });

  describe("sem perfil preenchido", () => {
    it("recusa criar as guias e não salva nada", async () => {
      const { guides, useCase } = setup({ profile: null });

      await expect(useCase.execute({ year: 2026 })).rejects.toThrow(BusinessRuleViolationError);

      expect(guides.all()).toHaveLength(0);
    });

    it("recusa completar um ano que tem guias faltando", async () => {
      const guides = new InMemoryDasGuideRepository();
      guides.seed(dasGuide("jan", 1, 2026));
      const { useCase } = setup({ guides, profile: null });

      await expect(useCase.execute({ year: 2026 })).rejects.toThrow(BusinessRuleViolationError);

      expect(guides.all()).toHaveLength(1);
    });
  });

  describe("duas requisições ao mesmo tempo", () => {
    it("devolve a guia que ficou salva, e não a que esta requisição montou", async () => {
      // Simula outra requisição criando janeiro logo antes da nossa gravação.
      class RacingRepository extends InMemoryDasGuideRepository {
        override async addMany(guides: readonly DasGuide[]): Promise<void> {
          this.seed(dasGuide("winner", 1, 2026));
          await super.addMany(guides);
        }
      }
      const guides = new RacingRepository();
      const { useCase } = setup({ guides });

      const result = await useCase.execute({ year: 2026 });

      expect(result).toHaveLength(12);
      expect(result[0].id).toBe("winner");
      expect(new Set(result.map((guide) => guide.month)).size).toBe(12);
      expect(guides.all()).toHaveLength(12);
    });
  });

  describe("entradas inválidas", () => {
    it.each([1899, 10_000, 2026.5, Number.NaN])("rejeita o ano %s", async (year) => {
      const { guides, useCase } = setup();

      await expect(useCase.execute({ year })).rejects.toThrow(InvalidValueError);

      expect(guides.all()).toHaveLength(0);
    });
  });
});