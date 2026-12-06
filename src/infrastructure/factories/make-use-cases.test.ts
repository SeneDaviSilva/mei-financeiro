import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { CreateTransactionUseCase } from "../../application/financial/create-transaction.use-case";
import { DeleteTransactionUseCase } from "../../application/financial/delete-transaction.use-case";
import { ExportCashBookUseCase } from "../../application/financial/export-cash-book.use-case";
import { GetDashboardMetricsUseCase } from "../../application/financial/get-dashboard-metrics.use-case";
import { ListCategoriesUseCase } from "../../application/financial/list-categories.use-case";
import { ListTransactionsUseCase } from "../../application/financial/list-transactions.use-case";
import { UpdateTransactionUseCase } from "../../application/financial/update-transaction.use-case";
import { GetCompanyProfileUseCase } from "../../application/identity/get-company-profile.use-case";
import { UpdateCompanyProfileUseCase } from "../../application/identity/update-company-profile.use-case";
import { ListAnnualDasUseCase } from "../../application/tax-compliance/list-annual-das.use-case";
import { ToggleDasPaymentUseCase } from "../../application/tax-compliance/toggle-das-payment.use-case";
import { FixedClock } from "../../application/testing/fixed-clock";
import { SystemClock } from "../clock/system-clock";
import type { CategoryRow } from "../database/supabase/mappers/category.mapper";
import type {
  DasGuideRow,
  DasGuideUpdateRow,
} from "../database/supabase/mappers/das-guide.mapper";
import type {
  TransactionInsertRow,
  TransactionRow,
} from "../database/supabase/mappers/transaction.mapper";
import { createUseCases, makeUseCases } from "./make-use-cases";

const SALES_CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const TRANSACTION_ID = "22222222-2222-4222-8222-222222222222";
const GUIDE_ID = "33333333-3333-4333-8333-333333333333";

const DEFAULT_CATEGORIES: readonly CategoryRow[] = [
  {
    id: SALES_CATEGORY_ID,
    name: "Vendas de produtos",
    type: "INCOME",
  },
];

interface QueryResult<T> {
  readonly data: T;
  readonly error: null;
}

interface SelectBuilder<Row extends object> extends Promise<QueryResult<readonly Row[]>> {
  eq(column: string, value: unknown): SelectBuilder<Row>;
  gte(column: string, value: string): SelectBuilder<Row>;
  lte(column: string, value: string): SelectBuilder<Row>;
  order(column: string, options?: { ascending?: boolean }): SelectBuilder<Row>;
  range(from: number, to: number): SelectBuilder<Row>;
  maybeSingle(): Promise<QueryResult<Row | null>>;
}

function makeSelectBuilder<Row extends object>(rows: readonly Row[]): SelectBuilder<Row> {
  const result: QueryResult<readonly Row[]> = { data: rows, error: null };

  return Object.assign(Promise.resolve(result), {
    eq(column: string, value: unknown) {
      return makeSelectBuilder(
        rows.filter((row) => (row as unknown as Record<string, unknown>)[column] === value),
      );
    },
    gte(column: string, value: string) {
      return makeSelectBuilder(
        rows.filter((row) => String((row as unknown as Record<string, unknown>)[column]) >= value),
      );
    },
    lte(column: string, value: string) {
      return makeSelectBuilder(
        rows.filter((row) => String((row as unknown as Record<string, unknown>)[column]) <= value),
      );
    },
    order(column: string, options?: { ascending?: boolean }) {
      const ascending = options?.ascending ?? true;
      const sorted = [...rows].sort((a, b) => {
        const left = (a as unknown as Record<string, unknown>)[column];
        const right = (b as unknown as Record<string, unknown>)[column];
        if (typeof left === "number" && typeof right === "number") {
          return ascending ? left - right : right - left;
        }
        const comparison = String(left ?? "").localeCompare(String(right ?? ""));
        return ascending ? comparison : -comparison;
      });
      return makeSelectBuilder(sorted);
    },
    range(from: number, to: number) {
      return makeSelectBuilder(rows.slice(from, to + 1));
    },
    async maybeSingle(): Promise<QueryResult<Row | null>> {
      return { data: rows[0] ?? null, error: null };
    },
  });
}

interface FakeSupabaseOptions {
  readonly categories?: readonly CategoryRow[];
  readonly transactions?: readonly TransactionRow[];
  readonly dasGuides?: readonly DasGuideRow[];
}

function createFakeSupabaseClient(options: FakeSupabaseOptions = {}) {
  const categories = [...(options.categories ?? DEFAULT_CATEGORIES)];
  const transactions = [...(options.transactions ?? [])];
  const dasGuides = [...(options.dasGuides ?? [])];
  const insertedTransactions: TransactionInsertRow[] = [];
  let categoriesSelectCount = 0;

  const client = {
    from(table: string) {
      switch (table) {
        case "categories":
          return {
            select() {
              categoriesSelectCount += 1;
              return makeSelectBuilder(categories);
            },
          };
        case "transactions":
          return {
            select() {
              return makeSelectBuilder(transactions);
            },
            async insert(row: TransactionInsertRow) {
              insertedTransactions.push(row);
              return { error: null };
            },
          };
        case "das_guides":
          return {
            select() {
              return makeSelectBuilder(dasGuides);
            },
            update(patch: DasGuideUpdateRow) {
              return {
                eq(column: string, value: unknown) {
                  return {
                    async select() {
                      const updatedIds: { id: string }[] = [];
                      for (let index = 0; index < dasGuides.length; index += 1) {
                        const current = dasGuides[index];
                        if (
                          (current as unknown as Record<string, unknown>)[column] === value
                        ) {
                          dasGuides[index] = { ...current, ...patch };
                          updatedIds.push({ id: current.id });
                        }
                      }
                      return { data: updatedIds, error: null };
                    },
                  };
                },
              };
            },
          };
        default:
          throw new Error(`Tabela não simulada no fake: ${table}`);
      }
    },
  } as unknown as SupabaseClient;

  return {
    client,
    insertedTransactions,
    getCategoriesSelectCount: () => categoriesSelectCount,
  };
}

function expectAllUseCaseInstances(useCases: ReturnType<typeof createUseCases>): void {
  expect(useCases.createTransaction).toBeInstanceOf(CreateTransactionUseCase);
  expect(useCases.updateTransaction).toBeInstanceOf(UpdateTransactionUseCase);
  expect(useCases.deleteTransaction).toBeInstanceOf(DeleteTransactionUseCase);
  expect(useCases.listTransactions).toBeInstanceOf(ListTransactionsUseCase);
  expect(useCases.listCategories).toBeInstanceOf(ListCategoriesUseCase);
  expect(useCases.getDashboardMetrics).toBeInstanceOf(GetDashboardMetricsUseCase);
  expect(useCases.exportCashBook).toBeInstanceOf(ExportCashBookUseCase);
  expect(useCases.listAnnualDas).toBeInstanceOf(ListAnnualDasUseCase);
  expect(useCases.toggleDasPayment).toBeInstanceOf(ToggleDasPaymentUseCase);
  expect(useCases.getCompanyProfile).toBeInstanceOf(GetCompanyProfileUseCase);
  expect(useCases.updateCompanyProfile).toBeInstanceOf(UpdateCompanyProfileUseCase);
}

describe("createUseCases e makeUseCases", () => {
  it("instancia todos os 11 casos de uso e preserva o clock injetado em createUseCases", () => {
    const fixedClock = new FixedClock("2026-12-15");
    const fake = createFakeSupabaseClient();

    const useCases = createUseCases(fake.client, fixedClock);

    expectAllUseCaseInstances(useCases);
    expect(useCases.clock).toBe(fixedClock);
  });

  it("instancia todos os 11 casos de uso com SystemClock em makeUseCases sem chamar cookies()", async () => {
    const fake = createFakeSupabaseClient();

    const useCases = await makeUseCases(fake.client);

    expectAllUseCaseInstances(useCases);
    expect(useCases.clock).toBeInstanceOf(SystemClock);
  });

  it("compartilha o mesmo SupabaseCategoryRepository entre listCategories, listTransactions e createTransaction", async () => {
    const fixedClock = new FixedClock("2026-12-15");
    const fake = createFakeSupabaseClient();
    const useCases = createUseCases(fake.client, fixedClock);

    const categories = await useCases.listCategories.execute();
    const transactions = await useCases.listTransactions.execute({ month: 12, year: 2026 });
    const created = await useCases.createTransaction.execute({
      type: "INCOME",
      amountCents: 15_000,
      date: "2026-12-15",
      description: "Venda no balcão",
      categoryId: SALES_CATEGORY_ID,
    });

    expect(categories).toEqual([
      {
        id: SALES_CATEGORY_ID,
        name: "Vendas de produtos",
        type: "INCOME",
      },
    ]);
    expect(transactions).toEqual([]);
    expect(created.type).toBe("INCOME");
    expect(created.amountCents).toBe(15_000);
    expect(created.date).toBe("2026-12-15");
    expect(created.description).toBe("Venda no balcão");
    expect(created.categoryId).toBe(SALES_CATEGORY_ID);
    expect(created.categoryName).toBe("Vendas de produtos");
    expect(fake.insertedTransactions).toHaveLength(1);
    expect(fake.getCategoriesSelectCount()).toBe(1);
  });

  it("reutiliza o catálogo em cache quando listTransactions devolve lançamentos", async () => {
    const fixedClock = new FixedClock("2026-12-15");
    const fake = createFakeSupabaseClient({
      transactions: [
        {
          id: TRANSACTION_ID,
          type: "INCOME",
          category_id: SALES_CATEGORY_ID,
          amount_cents: 12_500,
          occurred_on: "2026-12-10",
          description: "Venda registrada",
        },
      ],
    });
    const useCases = createUseCases(fake.client, fixedClock);

    await useCases.listCategories.execute();
    const transactions = await useCases.listTransactions.execute({ month: 12, year: 2026 });

    expect(transactions).toHaveLength(1);
    expect(transactions[0].categoryName).toBe("Vendas de produtos");
    expect(fake.getCategoriesSelectCount()).toBe(1);
  });

  it("usa o fixedClock injetado nos casos de uso dependentes da data de hoje", async () => {
    const fixedClock = new FixedClock("2026-12-15");
    const fake = createFakeSupabaseClient({
      dasGuides: [
        {
          id: GUIDE_ID,
          competence_month: 11,
          competence_year: 2026,
          amount_cents: 7_000,
          due_date: "2026-12-20",
          paid_on: null,
        },
      ],
    });
    const useCases = createUseCases(fake.client, fixedClock);

    const updated = await useCases.toggleDasPayment.execute({
      id: GUIDE_ID,
      paid: true,
    });

    expect(updated.status).toBe("PAID");
    expect(updated.paidOn).toBe("2026-12-15");
  });
});