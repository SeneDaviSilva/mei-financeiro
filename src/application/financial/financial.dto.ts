import type { Category, TransactionType } from "../../domain/financial/entities/category.entity";
import type { Transaction } from "../../domain/financial/entities/transaction.entity";
import type { CategoryTotal } from "../../domain/financial/repositories/transaction.repository";
import type { Money } from "../../domain/shared/value-objects/money.vo";
import type {
  ThermometerReading,
  ThermometerStatus,
} from "../../domain/tax-compliance/services/mei-thermometer.service";

/*
 * Contratos de saída do contexto financial. São dados simples (texto e números),
 * sem classes do domínio, para poderem atravessar a fronteira entre Server e
 * Client Components. Dinheiro vai em centavos e datas no formato "AAAA-MM-DD".
 */

export interface TransactionDto {
  readonly id: string;
  readonly type: TransactionType;
  readonly amountCents: number;
  readonly date: string;
  readonly description: string;
  readonly categoryId: string;
  readonly categoryName: string;
}

export function toTransactionDto(transaction: Transaction): TransactionDto {
  return {
    id: transaction.id,
    type: transaction.type,
    amountCents: transaction.amount.toCents(),
    date: transaction.date.toISO(),
    description: transaction.description,
    categoryId: transaction.category.id,
    categoryName: transaction.category.name,
  };
}

export interface CategoryDto {
  readonly id: string;
  readonly name: string;
  readonly type: TransactionType;
}

export function toCategoryDto(category: Category): CategoryDto {
  return { id: category.id, name: category.name, type: category.type };
}

export interface CategoryTotalDto {
  readonly categoryId: string;
  readonly categoryName: string;
  readonly totalCents: number;
}

export function toCategoryTotalDto(total: CategoryTotal): CategoryTotalDto {
  return {
    categoryId: total.category.id,
    categoryName: total.category.name,
    totalCents: total.total.toCents(),
  };
}

export interface TotalsDto {
  readonly incomeCents: number;
  readonly expenseCents: number;
  /** Entradas menos saídas. Pode ser negativo. */
  readonly balanceCents: number;
}

export function toTotalsDto(income: Money, expense: Money): TotalsDto {
  return {
    incomeCents: income.toCents(),
    expenseCents: expense.toCents(),
    balanceCents: income.subtract(expense).toCents(),
  };
}

export interface MonthlyTotalsDto extends TotalsDto {
  /** De 1 a 12. */
  readonly month: number;
}

export interface ThermometerDto {
  readonly status: ThermometerStatus;
  readonly accumulatedRevenueCents: number;
  readonly ceilingCents: number;
  readonly remainingCents: number;
  readonly excessCents: number;
  /** Receita acumulada dividida pelo teto (0.83 = 83%). Pode passar de 1. */
  readonly usageRatio: number;
  /** `true` se o excesso passou da tolerância de 20%, o que implica desenquadramento. */
  readonly exceedsTolerance: boolean;
}

export function toThermometerDto(reading: ThermometerReading): ThermometerDto {
  return {
    status: reading.status,
    accumulatedRevenueCents: reading.accumulatedRevenue.toCents(),
    ceilingCents: reading.ceiling.toCents(),
    remainingCents: reading.remaining.toCents(),
    excessCents: reading.excess.toCents(),
    usageRatio: reading.usageRatio,
    exceedsTolerance: reading.exceedsTolerance,
  };
}

export interface DashboardMetricsDto {
  readonly month: number;
  readonly year: number;
  /** Totais do mês escolhido. */
  readonly monthTotals: TotalsDto;
  /** Totais do ano inteiro do mês escolhido. */
  readonly yearTotals: TotalsDto;
  /** Os 12 meses do ano, de janeiro a dezembro, com zero nos meses sem movimento. */
  readonly monthlySeries: readonly MonthlyTotalsDto[];
  /** Entradas do mês por categoria, da maior para a menor. */
  readonly incomeByCategory: readonly CategoryTotalDto[];
  /** Saídas do mês por categoria, da maior para a menor. */
  readonly expenseByCategory: readonly CategoryTotalDto[];
  readonly thermometer: ThermometerDto;
}