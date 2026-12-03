import { describe, expect, it } from "vitest";
import type { CompanyProfile } from "../../domain/identity/entities/company-profile.entity";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { Money } from "../../domain/shared/value-objects/money.vo";
import { MeiRevenueThermometerService } from "../../domain/tax-compliance/services/mei-thermometer.service";
import {
  expense,
  income,
  makeProfile,
  rentCategory,
  servicesCategory,
} from "../testing/fixtures";
import { InMemoryProfileRepository } from "../testing/in-memory-profile.repository";
import { InMemoryTransactionRepository } from "../testing/in-memory-transaction.repository";
import { GetDashboardMetricsUseCase } from "./get-dashboard-metrics.use-case";

/*
 * Receitas de 2026: 100.000 + 200.000 + 500.000 + 300.000 = 1.100.000 centavos.
 * Despesas de 2026: 30.000 + 100.000 + 50.000 = 180.000 centavos.
 */
function setup(profile: CompanyProfile | null = makeProfile()) {
  const transactions = new InMemoryTransactionRepository();
  transactions.seed(
    income("jan-in", 100_000, "2026-01-10"),
    expense("jan-out", 30_000, "2026-01-15"),
    income("mar-in", 200_000, "2026-03-05", servicesCategory),
    income("dez-in-1", 500_000, "2026-12-02"),
    income("dez-in-2", 300_000, "2026-12-10", servicesCategory),
    expense("dez-out-1", 100_000, "2026-12-05"),
    expense("dez-out-2", 50_000, "2026-12-20", rentCategory),
    // Outros anos: não podem entrar nas contas de 2026.
    income("2025-in", 999_999, "2025-12-31"),
    income("2027-in", 888_888, "2027-01-02"),
  );
  return new GetDashboardMetricsUseCase(
    transactions,
    new InMemoryProfileRepository(profile),
    new MeiRevenueThermometerService(),
  );
}

function profileWithCeiling(ceilingCents: number): CompanyProfile {
  return makeProfile({ annualCeiling: Money.fromCents(ceilingCents) });
}

describe("GetDashboardMetricsUseCase", () => {
  describe("totais", () => {
    it("calcula os totais do mês escolhido", async () => {
      const dto = await setup().execute({ month: 12, year: 2026 });
      expect(dto.month).toBe(12);
      expect(dto.year).toBe(2026);
      expect(dto.monthTotals).toEqual({
        incomeCents: 800_000,
        expenseCents: 150_000,
        balanceCents: 650_000,
      });
    });

    it("calcula os totais do ano, sem contar o ano anterior nem o seguinte", async () => {
      const dto = await setup().execute({ month: 12, year: 2026 });
      expect(dto.yearTotals).toEqual({
        incomeCents: 1_100_000,
        expenseCents: 180_000,
        balanceCents: 920_000,
      });
    });

    it("mês sem movimento: totais do mês zerados, totais do ano preservados", async () => {
      const dto = await setup().execute({ month: 6, year: 2026 });
      expect(dto.monthTotals).toEqual({ incomeCents: 0, expenseCents: 0, balanceCents: 0 });
      expect(dto.yearTotals.incomeCents).toBe(1_100_000);
      expect(dto.incomeByCategory).toEqual([]);
      expect(dto.expenseByCategory).toEqual([]);
    });

    it("ano sem nenhum lançamento: tudo zerado e termômetro seguro", async () => {
      const dto = await setup().execute({ month: 6, year: 2030 });
      expect(dto.monthTotals.incomeCents).toBe(0);
      expect(dto.yearTotals).toEqual({ incomeCents: 0, expenseCents: 0, balanceCents: 0 });
      expect(dto.thermometer.status).toBe("SAFE");
      expect(dto.thermometer.remainingCents).toBe(8_100_000);
      expect(dto.thermometer.usageRatio).toBe(0);
    });
  });

  describe("série mensal", () => {
    it("traz os 12 meses, de janeiro a dezembro", async () => {
      const dto = await setup().execute({ month: 12, year: 2026 });
      expect(dto.monthlySeries.map((entry) => entry.month)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
      ]);
    });

    it("preenche com zero os meses sem movimento", async () => {
      const dto = await setup().execute({ month: 12, year: 2026 });
      expect(dto.monthlySeries[1]).toEqual({
        month: 2,
        incomeCents: 0,
        expenseCents: 0,
        balanceCents: 0,
      });
    });

    it("traz os valores dos meses com movimento", async () => {
      const dto = await setup().execute({ month: 12, year: 2026 });
      expect(dto.monthlySeries[0]).toEqual({
        month: 1,
        incomeCents: 100_000,
        expenseCents: 30_000,
        balanceCents: 70_000,
      });
      expect(dto.monthlySeries[2].incomeCents).toBe(200_000);
      expect(dto.monthlySeries[11].balanceCents).toBe(650_000);
    });
  });

  describe("totais por categoria", () => {
    it("lista as entradas do mês da maior para a menor", async () => {
      const dto = await setup().execute({ month: 12, year: 2026 });
      expect(dto.incomeByCategory).toEqual([
        { categoryId: "cat-sales", categoryName: "Vendas", totalCents: 500_000 },
        { categoryId: "cat-services", categoryName: "Serviços", totalCents: 300_000 },
      ]);
    });

    it("lista as saídas do mês da maior para a menor", async () => {
      const dto = await setup().execute({ month: 12, year: 2026 });
      expect(dto.expenseByCategory).toEqual([
        { categoryId: "cat-supplies", categoryName: "Insumos", totalCents: 100_000 },
        { categoryId: "cat-rent", categoryName: "Aluguel", totalCents: 50_000 },
      ]);
    });
  });

  describe("termômetro MEI", () => {
    it("usa só as entradas do ano como receita acumulada", async () => {
      const { thermometer } = await setup().execute({ month: 12, year: 2026 });
      expect(thermometer.status).toBe("SAFE");
      expect(thermometer.accumulatedRevenueCents).toBe(1_100_000);
      expect(thermometer.ceilingCents).toBe(8_100_000);
      expect(thermometer.remainingCents).toBe(7_000_000);
      expect(thermometer.excessCents).toBe(0);
      expect(thermometer.usageRatio).toBeCloseTo(1_100_000 / 8_100_000, 10);
    });

    it("usa o teto do perfil do usuário", async () => {
      const { thermometer } = await setup(profileWithCeiling(2_000_000)).execute({
        month: 12,
        year: 2026,
      });
      expect(thermometer.ceilingCents).toBe(2_000_000);
      expect(thermometer.usageRatio).toBeCloseTo(0.55, 10);
    });

    it("sem perfil preenchido, usa o teto padrão de R$ 81.000,00", async () => {
      const { thermometer } = await setup(null).execute({ month: 12, year: 2026 });
      expect(thermometer.ceilingCents).toBe(8_100_000);
      expect(thermometer.status).toBe("SAFE");
    });

    it("a partir de 80% do teto, entra em atenção", async () => {
      // 80% de 1.300.000 é 1.040.000, e a receita é 1.100.000.
      const { thermometer } = await setup(profileWithCeiling(1_300_000)).execute({
        month: 12,
        year: 2026,
      });
      expect(thermometer.status).toBe("WARNING");
    });

    it("receita exatamente no teto: atenção, e não excedido", async () => {
      const { thermometer } = await setup(profileWithCeiling(1_100_000)).execute({
        month: 12,
        year: 2026,
      });
      expect(thermometer.status).toBe("WARNING");
      expect(thermometer.remainingCents).toBe(0);
      expect(thermometer.excessCents).toBe(0);
      expect(thermometer.usageRatio).toBe(1);
    });

    it("acima do teto: excedido, ainda dentro da tolerância de 20%", async () => {
      // Tolerância de 1.000.000 + 20% = 1.200.000, e a receita é 1.100.000.
      const { thermometer } = await setup(profileWithCeiling(1_000_000)).execute({
        month: 12,
        year: 2026,
      });
      expect(thermometer.status).toBe("EXCEEDED");
      expect(thermometer.excessCents).toBe(100_000);
      expect(thermometer.exceedsTolerance).toBe(false);
    });

    it("acima da tolerância de 20%: excedido e com desenquadramento", async () => {
      // Tolerância de 900.000 + 20% = 1.080.000, e a receita é 1.100.000.
      const { thermometer } = await setup(profileWithCeiling(900_000)).execute({
        month: 12,
        year: 2026,
      });
      expect(thermometer.status).toBe("EXCEEDED");
      expect(thermometer.exceedsTolerance).toBe(true);
    });
  });

  describe("entradas inválidas", () => {
    it.each([0, 13])("rejeita o mês %s", async (month) => {
      await expect(setup().execute({ month, year: 2026 })).rejects.toThrow(InvalidValueError);
    });
  });
});