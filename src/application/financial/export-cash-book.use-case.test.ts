import { describe, expect, it } from "vitest";
import type { CompanyProfile } from "../../domain/identity/entities/company-profile.entity";
import {
  BusinessRuleViolationError,
  InvalidValueError,
} from "../../domain/shared/errors/domain.error";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { FakeReportExporter } from "../testing/fake-report-exporter";
import { expense, income, makeProfile, servicesCategory } from "../testing/fixtures";
import { InMemoryProfileRepository } from "../testing/in-memory-profile.repository";
import { InMemoryTransactionRepository } from "../testing/in-memory-transaction.repository";
import { ExportCashBookUseCase } from "./export-cash-book.use-case";

function setup(profile: CompanyProfile | null = makeProfile()) {
  const transactions = new InMemoryTransactionRepository();
  transactions.seed(
    income("in-late", 10_000, "2026-12-20"),
    expense("out-mid", 3_000, "2026-12-05"),
    income("in-early", 20_000, "2026-12-01", servicesCategory),
    // Outro mês: não entra no relatório de dezembro.
    income("other-month", 99_000, "2026-11-30"),
    // Mês só com despesa: o saldo fica negativo.
    expense("only-expense", 5_000, "2026-10-12"),
  );
  const exporter = new FakeReportExporter();
  const useCase = new ExportCashBookUseCase(
    transactions,
    new InMemoryProfileRepository(profile),
    exporter,
  );
  return { useCase, exporter };
}

describe("ExportCashBookUseCase", () => {
  it("entrega ao exportador as linhas do mês em ordem cronológica", async () => {
    const { useCase, exporter } = setup();

    await useCase.execute({ month: 12, year: 2026 });

    expect(exporter.reports).toHaveLength(1);
    const dates = exporter.reports[0].rows.map((row) => row.date.toISO());
    expect(dates).toEqual(["2026-12-01", "2026-12-05", "2026-12-20"]);
  });

  it("calcula os totais e o saldo", async () => {
    const { useCase, exporter } = setup();

    await useCase.execute({ month: 12, year: 2026 });

    const report = exporter.reports[0];
    expect(report.totalIncome.toCents()).toBe(30_000);
    expect(report.totalExpense.toCents()).toBe(3_000);
    expect(report.balance.toCents()).toBe(27_000);
  });

  it("copia os dados de cada lançamento para a linha do relatório", async () => {
    const { useCase, exporter } = setup();

    await useCase.execute({ month: 12, year: 2026 });

    const expenseRow = exporter.reports[0].rows[1];
    expect(expenseRow.description).toBe("Saída out-mid");
    expect(expenseRow.categoryName).toBe("Insumos");
    expect(expenseRow.type).toBe("EXPENSE");
    expect(expenseRow.amount.toCents()).toBe(3_000);
  });

  it("inclui o nome do negócio, o CNPJ e o período", async () => {
    const { useCase, exporter } = setup();

    await useCase.execute({ month: 12, year: 2026 });

    const report = exporter.reports[0];
    expect(report.businessName).toBe("Padaria Exemplo");
    expect(report.cnpj?.toMasked()).toBe("11.222.333/0001-81");
    expect(report.period.equals(CompetencePeriod.of(12, 2026))).toBe(true);
  });

  it("aceita um perfil sem CNPJ", async () => {
    const { useCase, exporter } = setup(makeProfile({ cnpj: null }));

    await useCase.execute({ month: 12, year: 2026 });

    expect(exporter.reports[0].cnpj).toBeNull();
  });

  it("devolve o arquivo gerado pelo exportador", async () => {
    const { useCase } = setup();

    const file = await useCase.execute({ month: 12, year: 2026 });

    expect(file.fileName).toBe("livro-caixa-teste.txt");
    expect(file.content).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("mês sem lançamentos continua gerando o relatório, com tudo zerado", async () => {
    const { useCase, exporter } = setup();

    await useCase.execute({ month: 1, year: 2026 });

    const report = exporter.reports[0];
    expect(report.rows).toEqual([]);
    expect(report.totalIncome.isZero()).toBe(true);
    expect(report.totalExpense.isZero()).toBe(true);
    expect(report.balance.isZero()).toBe(true);
  });

  it("mês só com despesas gera saldo negativo", async () => {
    const { useCase, exporter } = setup();

    await useCase.execute({ month: 10, year: 2026 });

    const report = exporter.reports[0];
    expect(report.totalIncome.isZero()).toBe(true);
    expect(report.totalExpense.toCents()).toBe(5_000);
    expect(report.balance.toCents()).toBe(-5_000);
    expect(report.balance.isNegative()).toBe(true);
  });

  it("sem perfil preenchido, recusa exportar e não chama o exportador", async () => {
    const { useCase, exporter } = setup(null);

    await expect(useCase.execute({ month: 12, year: 2026 })).rejects.toThrow(
      BusinessRuleViolationError,
    );
    expect(exporter.reports).toHaveLength(0);
  });

  it.each([0, 13])("rejeita o mês %s e não chama o exportador", async (month) => {
    const { useCase, exporter } = setup();

    await expect(useCase.execute({ month, year: 2026 })).rejects.toThrow(InvalidValueError);
    expect(exporter.reports).toHaveLength(0);
  });
});