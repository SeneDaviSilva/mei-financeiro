import { describe, expect, it } from "vitest";
import type { CreateTransactionInput } from "../../application/financial/create-transaction.use-case";
import type { UpdateTransactionInput } from "../../application/financial/update-transaction.use-case";
import { createTransactionSchema, updateTransactionSchema } from "./transaction.schema";

const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const TRANSACTION_ID = "22222222-2222-4222-9222-222222222222";

const validCreate = {
  type: "INCOME",
  amount: "12,34",
  date: "2026-12-05",
  description: "Venda no balcão",
  categoryId: CATEGORY_ID,
};

const validUpdate = {
  id: TRANSACTION_ID,
  amount: "12,34",
  date: "2026-12-05",
  description: "Venda no balcão",
  categoryId: CATEGORY_ID,
};

interface ParseOutcome {
  readonly success: boolean;
  readonly error?: { readonly issues: readonly { readonly path: readonly PropertyKey[] }[] };
}

/** Caminhos dos campos com erro, ex.: ["amount", "date"]. */
function failedPaths(result: ParseOutcome): string[] {
  return result.error ? result.error.issues.map((issue) => issue.path.join(".")) : [];
}

const invalidAmounts = ["", "   ", "0,00", "-10,00", "12,345", "abc"];
const invalidDates = ["", "05/12/2026", "2026-02-30", "2026-13-01", "2026-12-5"];
const invalidCategoryIds = ["", "cat-sales", "123", "11111111-1111-4111-8111-11111111111"];

const invalidDescriptions = [
  { label: "vazia", value: "" },
  { label: "só espaços", value: "   " },
  { label: "com 201 caracteres", value: "a".repeat(201) },
];

describe("createTransactionSchema", () => {
  it("converte o formulário em um CreateTransactionInput", () => {
    const result = createTransactionSchema.safeParse(validCreate);

    expect(result.success).toBe(true);
    if (result.success) {
      const input: CreateTransactionInput = result.data;
      expect(input).toEqual({
        type: "INCOME",
        amountCents: 1234,
        date: "2026-12-05",
        description: "Venda no balcão",
        categoryId: CATEGORY_ID,
      });
    }
  });

  it("remove espaços das pontas da descrição e da data", () => {
    const result = createTransactionSchema.safeParse({
      ...validCreate,
      date: " 2026-12-05 ",
      description: "  Venda no balcão  ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.date).toBe("2026-12-05");
      expect(result.data.description).toBe("Venda no balcão");
    }
  });

  it("aceita descrição com exatamente 200 caracteres", () => {
    const result = createTransactionSchema.safeParse({
      ...validCreate,
      description: "a".repeat(200),
    });

    expect(result.success).toBe(true);
  });

  it.each(["INCOME", "EXPENSE"])("aceita o tipo %s", (type) => {
    const result = createTransactionSchema.safeParse({ ...validCreate, type });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe(type);
    }
  });

  it.each(["OTHER", "income", ""])("recusa o tipo %j", (type) => {
    const result = createTransactionSchema.safeParse({ ...validCreate, type });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toContain("type");
  });

  it.each(invalidAmounts)("recusa o valor %j", (amount) => {
    const result = createTransactionSchema.safeParse({ ...validCreate, amount });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toContain("amount");
  });

  it.each(invalidDates)("recusa a data %j", (date) => {
    const result = createTransactionSchema.safeParse({ ...validCreate, date });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toContain("date");
  });

  it.each(invalidDescriptions)("recusa a descrição $label", ({ value }) => {
    const result = createTransactionSchema.safeParse({ ...validCreate, description: value });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toContain("description");
  });

  it.each(invalidCategoryIds)("recusa a categoria %j", (categoryId) => {
    const result = createTransactionSchema.safeParse({ ...validCreate, categoryId });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toContain("categoryId");
  });

  it("aponta todos os campos inválidos de uma vez", () => {
    const result = createTransactionSchema.safeParse({
      ...validCreate,
      amount: "",
      date: "xx",
      categoryId: "abc",
    });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toEqual(expect.arrayContaining(["amount", "date", "categoryId"]));
  });
});

describe("updateTransactionSchema", () => {
  it("converte o formulário em um UpdateTransactionInput", () => {
    const result = updateTransactionSchema.safeParse(validUpdate);

    expect(result.success).toBe(true);
    if (result.success) {
      const input: UpdateTransactionInput = result.data;
      expect(input).toEqual({
        id: TRANSACTION_ID,
        amountCents: 1234,
        date: "2026-12-05",
        description: "Venda no balcão",
        categoryId: CATEGORY_ID,
      });
    }
  });

  it.each(["", "t-1", "123", "22222222-2222-4222-9222-22222222222"])("recusa o id %j", (id) => {
    const result = updateTransactionSchema.safeParse({ ...validUpdate, id });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toContain("id");
  });

  it("aplica as mesmas regras de valor, data, descrição e categoria", () => {
    const result = updateTransactionSchema.safeParse({
      ...validUpdate,
      amount: "0,00",
      date: "2026-02-30",
      description: "   ",
      categoryId: "x",
    });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toEqual(
      expect.arrayContaining(["amount", "date", "description", "categoryId"]),
    );
  });
});