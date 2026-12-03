import { describe, expect, it } from "vitest";
import {
  BusinessRuleViolationError,
  InvalidValueError,
  NotFoundError,
} from "../../domain/shared/errors/domain.error";
import { allCategories } from "../testing/fixtures";
import { InMemoryCategoryRepository } from "../testing/in-memory-category.repository";
import { InMemoryTransactionRepository } from "../testing/in-memory-transaction.repository";
import { CreateTransactionUseCase, type CreateTransactionInput } from "./create-transaction.use-case";

function setup() {
  const transactions = new InMemoryTransactionRepository();
  const categories = new InMemoryCategoryRepository(allCategories());
  const useCase = new CreateTransactionUseCase(transactions, categories);
  return { transactions, useCase };
}

const validInput: CreateTransactionInput = {
  type: "INCOME",
  amountCents: 15_000,
  date: "2026-12-02",
  description: "  Venda de produtos  ",
  categoryId: "cat-sales",
};

describe("CreateTransactionUseCase", () => {
  it("cria o lançamento, salva e devolve o DTO", async () => {
    const { transactions, useCase } = setup();

    const dto = await useCase.execute(validInput);

    expect(dto.id).not.toBe("");
    expect(dto.type).toBe("INCOME");
    expect(dto.amountCents).toBe(15_000);
    expect(dto.date).toBe("2026-12-02");
    expect(dto.description).toBe("Venda de produtos");
    expect(dto.categoryId).toBe("cat-sales");
    expect(dto.categoryName).toBe("Vendas");

    const saved = transactions.all();
    expect(saved).toHaveLength(1);
    expect(saved[0].id).toBe(dto.id);
  });

  it("cria uma saída com categoria de saída", async () => {
    const { useCase } = setup();
    const dto = await useCase.execute({ ...validInput, type: "EXPENSE", categoryId: "cat-supplies" });
    expect(dto.type).toBe("EXPENSE");
    expect(dto.categoryName).toBe("Insumos");
  });

  it("rejeita categoria inexistente e não salva nada", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, categoryId: "nao-existe" })).rejects.toThrow(
      NotFoundError,
    );
    expect(transactions.all()).toHaveLength(0);
  });

  it("rejeita categoria de outro tipo e não salva nada", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, categoryId: "cat-supplies" })).rejects.toThrow(
      BusinessRuleViolationError,
    );
    expect(transactions.all()).toHaveLength(0);
  });

  it.each([0, -100, 1.5, Number.NaN])("rejeita o valor %s e não salva nada", async (amountCents) => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, amountCents })).rejects.toThrow(
      InvalidValueError,
    );
    expect(transactions.all()).toHaveLength(0);
  });

  it.each(["2026-02-30", "02/12/2026", ""])("rejeita a data %j e não salva nada", async (date) => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, date })).rejects.toThrow(InvalidValueError);
    expect(transactions.all()).toHaveLength(0);
  });

  it("rejeita descrição em branco e não salva nada", async () => {
    const { transactions, useCase } = setup();
    await expect(useCase.execute({ ...validInput, description: "   " })).rejects.toThrow(
      InvalidValueError,
    );
    expect(transactions.all()).toHaveLength(0);
  });

  it("valida o formato da data antes de procurar a categoria", async () => {
    const { useCase } = setup();
    // A categoria não existe, mas o erro esperado é o da data, que é checada primeiro.
    await expect(
      useCase.execute({ ...validInput, categoryId: "nao-existe", date: "2026-02-30" }),
    ).rejects.toThrow(InvalidValueError);
  });
});