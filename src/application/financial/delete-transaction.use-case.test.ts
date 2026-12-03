import { describe, expect, it } from "vitest";
import { NotFoundError } from "../../domain/shared/errors/domain.error";
import { expense, income } from "../testing/fixtures";
import { InMemoryTransactionRepository } from "../testing/in-memory-transaction.repository";
import { DeleteTransactionUseCase } from "./delete-transaction.use-case";

function setup() {
  const transactions = new InMemoryTransactionRepository();
  transactions.seed(income("t-1", 10_000, "2026-12-02"), expense("t-2", 3_000, "2026-12-05"));
  const useCase = new DeleteTransactionUseCase(transactions);
  return { transactions, useCase };
}

describe("DeleteTransactionUseCase", () => {
  it("remove só o lançamento informado", async () => {
    const { transactions, useCase } = setup();

    await expect(useCase.execute({ id: "t-1" })).resolves.toBeUndefined();

    expect(transactions.all().map((transaction) => transaction.id)).toEqual(["t-2"]);
  });

  it("rejeita lançamento inexistente e não altera nada", async () => {
    const { transactions, useCase } = setup();

    await expect(useCase.execute({ id: "nao-existe" })).rejects.toThrow(NotFoundError);

    expect(transactions.all()).toHaveLength(2);
  });

  it("não encontra mais o lançamento depois de removido", async () => {
    const { transactions, useCase } = setup();
    await useCase.execute({ id: "t-1" });
    await expect(useCase.execute({ id: "t-1" })).rejects.toThrow(NotFoundError);
    expect(await transactions.findById("t-1")).toBeNull();
  });
});