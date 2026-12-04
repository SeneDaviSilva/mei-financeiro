import { describe, expect, it } from "vitest";
import { Category } from "../../../../domain/financial/entities/category.entity";
import {
  BusinessRuleViolationError,
  InvalidValueError,
} from "../../../../domain/shared/errors/domain.error";
import { CompetencePeriod } from "../../../../domain/shared/value-objects/competence-period.vo";
import {
  toCategoryTotal,
  toMonthlyTotals,
  toTransaction,
  toTransactionInsertRow,
  toTransactionUpdateRow,
  type TransactionRow,
} from "./transaction.mapper";

const sales = Category.restore({
  id: "11111111-1111-4111-8111-111111111111",
  name: "Vendas de produtos",
  type: "INCOME",
});
const supplies = Category.restore({
  id: "22222222-2222-4222-8222-222222222222",
  name: "Mercadorias e insumos",
  type: "EXPENSE",
});

const row: TransactionRow = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  type: "INCOME",
  category_id: sales.id,
  amount_cents: 15_000,
  occurred_on: "2026-12-02",
  description: "Venda de produtos",
};

describe("toTransaction", () => {
  it("converte a linha em entidade", () => {
    const transaction = toTransaction(row, sales);
    expect(transaction.id).toBe(row.id);
    expect(transaction.type).toBe("INCOME");
    expect(transaction.amount.toCents()).toBe(15_000);
    expect(transaction.date.toISO()).toBe("2026-12-02");
    expect(transaction.description).toBe("Venda de produtos");
    expect(transaction.category.id).toBe(sales.id);
    expect(transaction.competence.equals(CompetencePeriod.of(12, 2026))).toBe(true);
  });

  it("converte uma saída", () => {
    const expenseRow: TransactionRow = { ...row, type: "EXPENSE", category_id: supplies.id };
    expect(toTransaction(expenseRow, supplies).isExpense()).toBe(true);
  });

  it("aceita o valor como texto", () => {
    expect(toTransaction({ ...row, amount_cents: "15000" }, sales).amount.toCents()).toBe(15_000);
  });

  it("rejeita valor zero vindo do banco", () => {
    expect(() => toTransaction({ ...row, amount_cents: 0 }, sales)).toThrow(InvalidValueError);
  });

  it("rejeita valor que não é número", () => {
    expect(() => toTransaction({ ...row, amount_cents: "abc" }, sales)).toThrow(InvalidValueError);
  });

  it("rejeita data inexistente", () => {
    expect(() => toTransaction({ ...row, occurred_on: "2026-02-30" }, sales)).toThrow(
      InvalidValueError,
    );
  });

  it("rejeita categoria de outro tipo", () => {
    const mismatched: TransactionRow = { ...row, category_id: supplies.id };
    expect(() => toTransaction(mismatched, supplies)).toThrow(BusinessRuleViolationError);
  });

  it("rejeita uma categoria que não é a da linha", () => {
    expect(() => toTransaction(row, supplies)).toThrow("não corresponde");
  });
});

describe("toTransactionInsertRow", () => {
  it("devolve todos os campos, sem user_id", () => {
    expect(toTransactionInsertRow(toTransaction(row, sales))).toEqual(row);
  });
});

describe("toTransactionUpdateRow", () => {
  it("devolve só os campos que podem mudar, sem id nem type", () => {
    expect(toTransactionUpdateRow(toTransaction(row, sales))).toEqual({
      category_id: sales.id,
      amount_cents: 15_000,
      occurred_on: "2026-12-02",
      description: "Venda de produtos",
    });
  });

  it("acompanha as alterações feitas na entidade", () => {
    const transaction = toTransaction(row, sales);
    transaction.changeDescription("  Nova descrição  ");
    expect(toTransactionUpdateRow(transaction).description).toBe("Nova descrição");
  });
});

describe("toMonthlyTotals", () => {
  it("converte a linha da função SQL", () => {
    const totals = toMonthlyTotals(
      { competence_month: 3, income_cents: 200_000, expense_cents: 0 },
      2026,
    );
    expect(totals.period.equals(CompetencePeriod.of(3, 2026))).toBe(true);
    expect(totals.income.toCents()).toBe(200_000);
    expect(totals.expense.isZero()).toBe(true);
  });

  it("aceita os números como texto", () => {
    const totals = toMonthlyTotals(
      { competence_month: "12", income_cents: "500000", expense_cents: "150000" },
      2026,
    );
    expect(totals.period.month).toBe(12);
    expect(totals.income.toCents()).toBe(500_000);
    expect(totals.expense.toCents()).toBe(150_000);
  });

  it("rejeita mês inválido", () => {
    expect(() =>
      toMonthlyTotals({ competence_month: 13, income_cents: 0, expense_cents: 0 }, 2026),
    ).toThrow(InvalidValueError);
  });

  it("rejeita valor que não é número", () => {
    expect(() =>
      toMonthlyTotals({ competence_month: 1, income_cents: "abc", expense_cents: 0 }, 2026),
    ).toThrow(InvalidValueError);
  });
});

describe("toCategoryTotal", () => {
  it("converte a linha da função SQL", () => {
    const total = toCategoryTotal({ category_id: sales.id, total_cents: 500_000 }, sales);
    expect(total.category.id).toBe(sales.id);
    expect(total.total.toCents()).toBe(500_000);
  });

  it("rejeita uma categoria que não é a da linha", () => {
    expect(() =>
      toCategoryTotal({ category_id: sales.id, total_cents: 500_000 }, supplies),
    ).toThrow("não corresponde");
  });
});