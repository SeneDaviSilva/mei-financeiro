import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateTransactionUseCase } from "../../application/financial/create-transaction.use-case";
import { DeleteTransactionUseCase } from "../../application/financial/delete-transaction.use-case";
import { UpdateTransactionUseCase } from "../../application/financial/update-transaction.use-case";
import { income } from "../../application/testing/fixtures";
import { InMemoryCategoryRepository } from "../../application/testing/in-memory-category.repository";
import { InMemoryTransactionRepository } from "../../application/testing/in-memory-transaction.repository";
import { Category } from "../../domain/financial/entities/category.entity";

const { requireAuthMock, revalidatePathMock, makeUseCasesMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  makeUseCasesMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("../../infrastructure/auth/require-auth", () => ({
  requireAuth: requireAuthMock,
}));

vi.mock("../../infrastructure/factories/make-use-cases", () => ({
  makeUseCases: makeUseCasesMock,
}));

import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from "./transactions";

const SERVICES_CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const RENT_CATEGORY_ID = "22222222-2222-4222-8222-222222222222";
const EXISTING_TRANSACTION_ID = "33333333-3333-4333-8333-333333333333";

const servicesCategory = Category.restore({
  id: SERVICES_CATEGORY_ID,
  name: "Prestação de serviços",
  type: "INCOME",
});

const rentCategory = Category.restore({
  id: RENT_CATEGORY_ID,
  name: "Aluguel",
  type: "EXPENSE",
});

describe("transactions Server Actions", () => {
  let transactionsRepo: InMemoryTransactionRepository;
  let categoriesRepo: InMemoryCategoryRepository;

  beforeEach(() => {
    requireAuthMock.mockReset();
    requireAuthMock.mockResolvedValue("user-123");
    revalidatePathMock.mockClear();

    categoriesRepo = new InMemoryCategoryRepository([
      servicesCategory,
      rentCategory,
    ]);
    transactionsRepo = new InMemoryTransactionRepository();

    makeUseCasesMock.mockReset();
    makeUseCasesMock.mockResolvedValue({
      createTransaction: new CreateTransactionUseCase(transactionsRepo, categoriesRepo),
      updateTransaction: new UpdateTransactionUseCase(transactionsRepo, categoriesRepo),
      deleteTransaction: new DeleteTransactionUseCase(transactionsRepo),
    });
  });

  it("bloqueia operações quando requireAuth redireciona usuário não autenticado", async () => {
    requireAuthMock.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(createTransactionAction({})).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(updateTransactionAction({})).rejects.toThrow("NEXT_REDIRECT:/login");
    await expect(deleteTransactionAction({})).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(makeUseCasesMock).not.toHaveBeenCalled();
  });

  it("cria, atualiza e exclui lançamentos válidos revalidando /transactions e /dashboard", async () => {
    const createRes = await createTransactionAction({
      type: "INCOME",
      amountCents: 15000,
      date: "2026-05-10",
      description: "Consultoria técnica",
      categoryId: SERVICES_CATEGORY_ID,
    });

    expect(createRes.ok).toBe(true);
    if (!createRes.ok) return;

    expect(createRes.data.amountCents).toBe(15000);
    expect(createRes.data.categoryName).toBe("Prestação de serviços");
    expect(revalidatePathMock).toHaveBeenCalledWith("/transactions");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");

    const updateRes = await updateTransactionAction({
      id: createRes.data.id,
      amountCents: 22500,
      date: "2026-05-12",
      description: "Consultoria ampliada",
      categoryId: SERVICES_CATEGORY_ID,
    });

    expect(updateRes.ok).toBe(true);
    if (!updateRes.ok) return;
    expect(updateRes.data.amountCents).toBe(22500);

    const deleteRes = await deleteTransactionAction({ id: createRes.data.id });
    expect(deleteRes).toEqual({ ok: true, data: undefined });
  });

  it("traduz erro de regra de negócio ao tentar misturar categoria incompatível", async () => {
    const existing = income(
      EXISTING_TRANSACTION_ID,
      10000,
      "2026-05-10",
      servicesCategory,
    );
    transactionsRepo.seed(existing);

    const result = await updateTransactionAction({
      id: existing.id,
      amountCents: 5000,
      date: "2026-05-10",
      description: "Tentativa inválida",
      categoryId: RENT_CATEGORY_ID,
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("BUSINESS_RULE_VIOLATION");
  });

  it("rejeita payloads inválidos antes de chamar casos de uso", async () => {
    const result = await createTransactionAction({
      type: "INCOME",
      amountCents: -10,
      date: "2026-02-31",
      description: "",
      categoryId: "nao-uuid",
    });

    expect(result.ok).toBe(false);
    expect(makeUseCasesMock).not.toHaveBeenCalled();
  });
});
