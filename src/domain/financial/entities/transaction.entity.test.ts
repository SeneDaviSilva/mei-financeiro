import { describe, expect, it } from "vitest";
import {
  BusinessRuleViolationError,
  InvalidValueError,
} from "../../shared/errors/domain.error";
import { CalendarDate } from "../../shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../shared/value-objects/competence-period.vo";
import { Money } from "../../shared/value-objects/money.vo";
import { Category } from "./category.entity";
import { Transaction, type CreateTransactionProps } from "./transaction.entity";

const incomeCategory = Category.restore({ id: "cat-income", name: "Vendas", type: "INCOME" });
const otherIncomeCategory = Category.restore({
  id: "cat-income-2",
  name: "Serviços",
  type: "INCOME",
});
const expenseCategory = Category.restore({ id: "cat-expense", name: "Insumos", type: "EXPENSE" });

function baseProps(overrides: Partial<CreateTransactionProps> = {}): CreateTransactionProps {
  return {
    type: "INCOME",
    amount: Money.fromCents(15_000),
    date: CalendarDate.of(2026, 12, 2),
    description: "Venda de produtos",
    category: incomeCategory,
    ...overrides,
  };
}

function buildTransaction(overrides: Partial<CreateTransactionProps> = {}): Transaction {
  return Transaction.create(baseProps(overrides));
}

describe("Transaction", () => {
  describe("create", () => {
    it("cria uma entrada válida com id gerado", () => {
      const transaction = buildTransaction();
      expect(transaction.id).not.toBe("");
      expect(transaction.type).toBe("INCOME");
      expect(transaction.amount.toCents()).toBe(15_000);
      expect(transaction.date.toISO()).toBe("2026-12-02");
      expect(transaction.description).toBe("Venda de produtos");
      expect(transaction.category.equals(incomeCategory)).toBe(true);
      expect(transaction.isIncome()).toBe(true);
      expect(transaction.isExpense()).toBe(false);
    });

    it("cria uma saída válida", () => {
      const transaction = buildTransaction({ type: "EXPENSE", category: expenseCategory });
      expect(transaction.isExpense()).toBe(true);
      expect(transaction.isIncome()).toBe(false);
    });

    it("deriva a competência da data do lançamento", () => {
      expect(buildTransaction().competence.equals(CompetencePeriod.of(12, 2026))).toBe(true);
    });

    it("remove espaços nas pontas da descrição", () => {
      expect(buildTransaction({ description: "  Venda  " }).description).toBe("Venda");
    });

    it("gera ids diferentes a cada criação", () => {
      expect(buildTransaction().id).not.toBe(buildTransaction().id);
    });
  });

  describe("validações", () => {
    it("rejeita valor zero ou negativo", () => {
      expect(() => buildTransaction({ amount: Money.zero() })).toThrow(InvalidValueError);
      expect(() => buildTransaction({ amount: Money.fromCents(-100) })).toThrow(InvalidValueError);
    });

    it.each(["", "   "])("rejeita a descrição em branco %j", (description) => {
      expect(() => buildTransaction({ description })).toThrow(InvalidValueError);
    });

    it("aceita descrição com 200 caracteres e rejeita com 201", () => {
      expect(() => buildTransaction({ description: "a".repeat(200) })).not.toThrow();
      expect(() => buildTransaction({ description: "a".repeat(201) })).toThrow(InvalidValueError);
    });

    it("rejeita entrada com categoria de saída", () => {
      expect(() => buildTransaction({ type: "INCOME", category: expenseCategory })).toThrow(
        BusinessRuleViolationError,
      );
    });

    it("rejeita saída com categoria de entrada", () => {
      expect(() => buildTransaction({ type: "EXPENSE", category: incomeCategory })).toThrow(
        BusinessRuleViolationError,
      );
    });
  });

  describe("updateAmount", () => {
    it("troca o valor", () => {
      const transaction = buildTransaction();
      transaction.updateAmount(Money.fromCents(20_000));
      expect(transaction.amount.toCents()).toBe(20_000);
    });

    it("rejeita valor zero e mantém o anterior", () => {
      const transaction = buildTransaction();
      expect(() => transaction.updateAmount(Money.zero())).toThrow(InvalidValueError);
      expect(transaction.amount.toCents()).toBe(15_000);
    });
  });

  describe("changeDate", () => {
    it("troca a data e a competência acompanha", () => {
      const transaction = buildTransaction();
      transaction.changeDate(CalendarDate.of(2027, 1, 15));
      expect(transaction.date.toISO()).toBe("2027-01-15");
      expect(transaction.competence.equals(CompetencePeriod.of(1, 2027))).toBe(true);
    });
  });

  describe("changeDescription", () => {
    it("troca a descrição removendo espaços nas pontas", () => {
      const transaction = buildTransaction();
      transaction.changeDescription("  Nova descrição  ");
      expect(transaction.description).toBe("Nova descrição");
    });

    it("rejeita descrição em branco e mantém a anterior", () => {
      const transaction = buildTransaction();
      expect(() => transaction.changeDescription("   ")).toThrow(InvalidValueError);
      expect(transaction.description).toBe("Venda de produtos");
    });
  });

  describe("reclassify", () => {
    it("move para outra categoria do mesmo tipo", () => {
      const transaction = buildTransaction();
      transaction.reclassify(otherIncomeCategory);
      expect(transaction.category.equals(otherIncomeCategory)).toBe(true);
    });

    it("rejeita categoria de outro tipo e mantém a original", () => {
      const transaction = buildTransaction();
      expect(() => transaction.reclassify(expenseCategory)).toThrow(BusinessRuleViolationError);
      expect(transaction.category.equals(incomeCategory)).toBe(true);
    });
  });

  describe("restore", () => {
    it("mantém o id informado", () => {
      const transaction = Transaction.restore({ id: "t-1", ...baseProps() });
      expect(transaction.id).toBe("t-1");
    });

    it("rejeita id em branco", () => {
      expect(() => Transaction.restore({ id: "   ", ...baseProps() })).toThrow(InvalidValueError);
    });

    it("revalida os invariantes de dados persistidos", () => {
      expect(() =>
        Transaction.restore({ id: "t-1", ...baseProps({ category: expenseCategory }) }),
      ).toThrow(BusinessRuleViolationError);
    });
  });

  describe("equals", () => {
    it("compara pelo id, não pelo conteúdo", () => {
      const a = Transaction.restore({ id: "t-1", ...baseProps() });
      const sameId = Transaction.restore({
        id: "t-1",
        ...baseProps({ amount: Money.fromCents(1) }),
      });
      const otherId = Transaction.restore({ id: "t-2", ...baseProps() });
      expect(a.equals(sameId)).toBe(true);
      expect(a.equals(otherId)).toBe(false);
    });
  });
});