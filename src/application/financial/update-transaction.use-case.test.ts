import { describe, expect, it } from "vitest";
import {
  BusinessRuleViolationError,
  InvalidValueError,
  NotFoundError,
} from "../../domain/shared/errors/domain.error";
import { allCategories, income } from "../testing/fixtures";
import { InMemoryCategoryRepository } from "../testing/in-memory-category.repository";
import { InMemoryTransactionRepository } from "../testing/in-memory-transaction.repository";
import { UpdateTransactionUseCase, type UpdateTransactionInput } from "./update-transaction.use-case";

function setup() {
  const transactions = new InMemoryTransactionRepository();
  transactions.seed(income("t-existing", 10_000, "2026-12-02"));
  const categories = new InMemoryCategoryRepository(allCategories());
  const useCase = new UpdateTransactionUseCase(transactions, categories);
  return { transactions, useCase };
}

const validInput: UpdateTransactionInput = {
  id: "t-existing",
  amountCents: 25_000,
  date: "2027-01-15",
  description: "  Nova venda  ",
  categoryId: "cat-services",
};

/** O lançamento guardado continua exatamente como foi criado em `setup`. */
async function expectUnchanged(transactions: InMemoryTransactionRepository) {
  const stored = await transactions.findById("t-existing");
  expect(stored?.amount.toCents()).toBe(10_000);
  expect(stored?.date.toISO()).toBe("2026-12-02");
  expect(stored?.description).toBe("Entrada t-existing");
  expect(stored?.category.id).toBe("cat-sales");
}

describe("UpdateTransactionUseCase", () => {
  it("atualiza valor, data, descrição e categoria e devolve o DTO", async () => {
    const { transactions, useCase } = setup();

    const dto = await useCase.execute(validInput);

    expect(dto.id).toBe("t-existing");
    expect(dto.type).toBe("INCOME");
    expect(dto.amountCents).toBe(25_000);
    expect(dto.date).toBe("2027-01-15");
    expect(dto.description).toBe("Nova venda");
    expect(dto.categoryId).toBe("cat-services");

    const stored = await transactions.findById("t-existing");
    expect(stored?.amount.toCents()).toBe(25_000);
    expect(stored?.date.toISO()).toBe("2027-01-15");
    expect(stored?.description).toBe("Nova venda");
    expect(stored?.category.id).toBe("cat-services");
    expect(stored?.type).toBe("INCOME");
  });

  it("rejeita lançamento inexistente", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ ...validInput, id: "nao-existe" })).rejects.toThrow(
      NotFoundError,
    );
  });

  it("rejeita categoria inexistente e não altera nada", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, categoryId: "nao-existe" })).rejects.toThrow(
      NotFoundError,
    );
    await expectUnchanged(transactions);
  });

  it("rejeita categoria de outro tipo e não altera nada, nem o valor e a data que já tinham sido aplicados em memória", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, categoryId: "cat-supplies" })).rejects.toThrow(
      BusinessRuleViolationError,
    );
    await expectUnchanged(transactions);
  });

  it("rejeita valor zero e não altera nada", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, amountCents: 0 })).rejects.toThrow(
      InvalidValueError,
    );
    await expectUnchanged(transactions);
  });

  it("rejeita descrição em branco e não altera nada", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, description: "   " })).rejects.toThrow(
      InvalidValueError,
    );
    await expectUnchanged(transactions);
  });

  it("rejeita data inválida e não altera nada", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, date: "2026-02-30" })).rejects.toThrow(
      InvalidValueError,
    );
    await expectUnchanged(transactions);
  });

  it("valida o formato da data antes de procurar o lançamento", async () => {
    const { useCase } = setup();
    // O lançamento não existe, mas o erro esperado é o da data, que é checada primeiro.
    await expect(
      useCase.execute({ ...validInput, id: "nao-existe", date: "2026-02-30" }),
    ).rejects.toThrow(InvalidValueError);
  });
});