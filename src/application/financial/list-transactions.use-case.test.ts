import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { expense, income, servicesCategory } from "../testing/fixtures";
import { InMemoryTransactionRepository } from "../testing/in-memory-transaction.repository";
import { ListTransactionsUseCase } from "./list-transactions.use-case";

function setup() {
  const transactions = new InMemoryTransactionRepository();
  transactions.seed(
    income("t1", 10_000, "2026-12-01"),
    expense("t2", 3_000, "2026-12-10"),
    income("t3", 20_000, "2026-12-20", servicesCategory),
    // Mês anterior e mesmo mês de outro ano: não podem aparecer em dezembro de 2026.
    income("t4", 5_000, "2026-11-30"),
    income("t5", 7_000, "2027-12-05"),
  );
  return new ListTransactionsUseCase(transactions);
}

async function idsOf(
  useCase: ListTransactionsUseCase,
  input: Parameters<ListTransactionsUseCase["execute"]>[0],
) {
  const result = await useCase.execute(input);
  return result.map((transaction) => transaction.id);
}

describe("ListTransactionsUseCase", () => {
  it("devolve só os lançamentos do mês, do mais recente para o mais antigo", async () => {
    expect(await idsOf(setup(), { month: 12, year: 2026 })).toEqual(["t3", "t2", "t1"]);
  });

  it("não mistura o mesmo mês de anos diferentes", async () => {
    expect(await idsOf(setup(), { month: 12, year: 2027 })).toEqual(["t5"]);
  });

  it("filtra por tipo", async () => {
    const useCase = setup();
    expect(await idsOf(useCase, { month: 12, year: 2026, type: "INCOME" })).toEqual(["t3", "t1"]);
    expect(await idsOf(useCase, { month: 12, year: 2026, type: "EXPENSE" })).toEqual(["t2"]);
  });

  it("filtra por categoria", async () => {
    expect(await idsOf(setup(), { month: 12, year: 2026, categoryId: "cat-sales" })).toEqual([
      "t1",
    ]);
  });

  it("combina os filtros de tipo e de categoria", async () => {
    const ids = await idsOf(setup(), {
      month: 12,
      year: 2026,
      type: "INCOME",
      categoryId: "cat-services",
    });
    expect(ids).toEqual(["t3"]);
  });

  it("devolve lista vazia para um mês sem lançamentos", async () => {
    expect(await idsOf(setup(), { month: 1, year: 2026 })).toEqual([]);
  });

  it("devolve os dados em formato simples, sem classes do domínio", async () => {
    const result = await setup().execute({ month: 12, year: 2026, type: "EXPENSE" });
    expect(result).toEqual([
      {
        id: "t2",
        type: "EXPENSE",
        amountCents: 3_000,
        date: "2026-12-10",
        description: "Saída t2",
        categoryId: "cat-supplies",
        categoryName: "Insumos",
      },
    ]);
  });

  it.each([0, 13])("rejeita o mês %s", async (month) => {
    await expect(setup().execute({ month, year: 2026 })).rejects.toThrow(InvalidValueError);
  });

  it("lista todo o histórico quando mês e ano não são informados", async () => {
    expect(await idsOf(setup(), {})).toEqual(["t5", "t3", "t2", "t1", "t4"]);
  });

  it("filtra apenas por ano quando o mês é omitido", async () => {
    expect(await idsOf(setup(), { year: 2026 })).toEqual(["t3", "t2", "t1", "t4"]);
  });

  it("rejeita filtro com mês sem ano", async () => {
    await expect(setup().execute({ month: 12 })).rejects.toThrow(InvalidValueError);
  });
});