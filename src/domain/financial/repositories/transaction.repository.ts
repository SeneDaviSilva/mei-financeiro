import { CompetencePeriod } from "../../shared/value-objects/competence-period.vo";
import { Money } from "../../shared/value-objects/money.vo";
import { Category, type TransactionType } from "../entities/category.entity";
import { Transaction } from "../entities/transaction.entity";

/*
 * Todas as operações valem para o usuário autenticado. O isolamento entre
 * usuários é responsabilidade da implementação (no Supabase, o RLS).
 */

export interface TransactionListFilter {
  /** Competência (mês + ano). Omita para listar o ano inteiro ou todo o histórico. */
  readonly period?: CompetencePeriod;
  /** Ano específico quando `period` não é informado. */
  readonly year?: number;
  readonly type?: TransactionType;
  readonly categoryId?: string;
}

/** Totais de um mês. */
export interface MonthlyTotals {
  readonly period: CompetencePeriod;
  readonly income: Money;
  readonly expense: Money;
}

/** Total acumulado de uma categoria. */
export interface CategoryTotal {
  readonly category: Category;
  readonly total: Money;
}

/** Contrato transacional: carrega e persiste lançamentos. */
export interface TransactionWriteRepository {
  /** Retorna `null` se o lançamento não existir. */
  findById(id: string): Promise<Transaction | null>;

  add(transaction: Transaction): Promise<void>;

  /** Lança `NotFoundError` se o lançamento não existir. */
  update(transaction: Transaction): Promise<void>;

  /** Lança `NotFoundError` se o lançamento não existir. */
  remove(id: string): Promise<void>;
}

/** Contrato analítico: consultas de listagem e agregações para o painel. */
export interface TransactionReadRepository {
  /** Lançamentos do período, do mais recente para o mais antigo. */
  list(filter: TransactionListFilter): Promise<readonly Transaction[]>;

  /**
   * Totais por mês do ano informado, em ordem cronológica.
   * Retorna apenas os meses que têm lançamentos.
   */
  getMonthlyTotals(year: number): Promise<readonly MonthlyTotals[]>;

  /** Total por categoria no período, do maior para o menor valor. */
  getTotalsByCategory(
    period: CompetencePeriod,
    type: TransactionType,
  ): Promise<readonly CategoryTotal[]>;
}

/** União dos dois contratos, para a implementação concreta. */
export interface TransactionRepository
  extends TransactionWriteRepository,
    TransactionReadRepository {}