import type {
  Category,
  TransactionType,
} from "../../../../domain/financial/entities/category.entity";
import { Transaction } from "../../../../domain/financial/entities/transaction.entity";
import type {
  CategoryTotal,
  MonthlyTotals,
} from "../../../../domain/financial/repositories/transaction.repository";
import { CalendarDate } from "../../../../domain/shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../../../domain/shared/value-objects/money.vo";

/** Linha da tabela `transactions`, sem as colunas de controle. */
export interface TransactionRow {
  readonly id: string;
  readonly type: string;
  readonly category_id: string;
  readonly amount_cents: number | string;
  /** Formato "AAAA-MM-DD". */
  readonly occurred_on: string;
  readonly description: string;
}

export const TRANSACTION_COLUMNS = "id,type,category_id,amount_cents,occurred_on,description";

/** Linha para inserir. Não leva `user_id`: o banco preenche com `auth.uid()`. */
export interface TransactionInsertRow {
  readonly id: string;
  readonly type: TransactionType;
  readonly category_id: string;
  readonly amount_cents: number;
  readonly occurred_on: string;
  readonly description: string;
}

/** Campos que podem mudar. O `type` não muda: uma entrada nunca vira saída. */
export interface TransactionUpdateRow {
  readonly category_id: string;
  readonly amount_cents: number;
  readonly occurred_on: string;
  readonly description: string;
}

/** Retorno da função SQL `get_monthly_totals`. */
export interface MonthlyTotalsRow {
  readonly competence_month: number | string;
  readonly income_cents: number | string;
  readonly expense_cents: number | string;
}

/** Retorno da função SQL `get_totals_by_category`. */
export interface CategoryTotalRow {
  readonly category_id: string;
  readonly total_cents: number | string;
}

/** A categoria precisa ser a da linha. O domínio revalida valor, data e tipo. */
export function toTransaction(row: TransactionRow, category: Category): Transaction {
  if (row.category_id !== category.id) {
    throw new Error("A categoria informada não corresponde ao lançamento.");
  }
  return Transaction.restore({
    id: row.id,
    type: row.type as TransactionType,
    amount: Money.fromCents(Number(row.amount_cents)),
    date: CalendarDate.fromISO(row.occurred_on),
    description: row.description,
    category,
  });
}

export function toTransactionInsertRow(transaction: Transaction): TransactionInsertRow {
  return {
    id: transaction.id,
    type: transaction.type,
    category_id: transaction.category.id,
    amount_cents: transaction.amount.toCents(),
    occurred_on: transaction.date.toISO(),
    description: transaction.description,
  };
}

export function toTransactionUpdateRow(transaction: Transaction): TransactionUpdateRow {
  return {
    category_id: transaction.category.id,
    amount_cents: transaction.amount.toCents(),
    occurred_on: transaction.date.toISO(),
    description: transaction.description,
  };
}

export function toMonthlyTotals(row: MonthlyTotalsRow, year: number): MonthlyTotals {
  return {
    period: CompetencePeriod.of(Number(row.competence_month), year),
    income: Money.fromCents(Number(row.income_cents)),
    expense: Money.fromCents(Number(row.expense_cents)),
  };
}

export function toCategoryTotal(row: CategoryTotalRow, category: Category): CategoryTotal {
  if (row.category_id !== category.id) {
    throw new Error("A categoria informada não corresponde ao total.");
  }
  return { category, total: Money.fromCents(Number(row.total_cents)) };
}