import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Category,
  TransactionType,
} from "../../../../domain/financial/entities/category.entity";
import type { Transaction } from "../../../../domain/financial/entities/transaction.entity";
import type { CategoryRepository } from "../../../../domain/financial/repositories/category.repository";
import type {
  CategoryTotal,
  MonthlyTotals,
  TransactionListFilter,
  TransactionRepository,
} from "../../../../domain/financial/repositories/transaction.repository";
import { NotFoundError } from "../../../../domain/shared/errors/domain.error";
import { CalendarDate } from "../../../../domain/shared/value-objects/calendar-date.vo";
import type { CompetencePeriod } from "../../../../domain/shared/value-objects/competence-period.vo";
import { DatabaseError } from "../database-error";
import {
  type CategoryTotalRow,
  type MonthlyTotalsRow,
  TRANSACTION_COLUMNS,
  type TransactionRow,
  toCategoryTotal,
  toMonthlyTotals,
  toTransaction,
  toTransactionInsertRow,
  toTransactionUpdateRow,
} from "../mappers/transaction.mapper";
import { isUuid } from "../uuid";

const PAGE_SIZE = 1000;

export class SupabaseTransactionRepository implements TransactionRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly categoryRepository: CategoryRepository,
  ) {}

  async findById(id: string): Promise<Transaction | null> {
    if (!isUuid(id)) {
      return null;
    }

    const { data, error } = await this.client
      .from("transactions")
      .select(TRANSACTION_COLUMNS)
      .eq("id", id)
      .maybeSingle<TransactionRow>();

    if (error) {
      throw new DatabaseError();
    }
    if (!data) {
      return null;
    }

    const category = await this.categoryRepository.findById(data.category_id);
    if (!category) {
      throw new DatabaseError();
    }

    return toTransaction(data, category);
  }

  async add(transaction: Transaction): Promise<void> {
    const { error } = await this.client
      .from("transactions")
      .insert(toTransactionInsertRow(transaction));

    if (error) {
      throw new DatabaseError();
    }
  }

  async update(transaction: Transaction): Promise<void> {
    if (!isUuid(transaction.id)) {
      throw new NotFoundError("Lançamento não encontrado.");
    }

    const { data, error } = await this.client
      .from("transactions")
      .update(toTransactionUpdateRow(transaction))
      .eq("id", transaction.id)
      .select("id");

    if (error) {
      throw new DatabaseError();
    }
    if (!data || data.length === 0) {
      throw new NotFoundError("Lançamento não encontrado.");
    }
  }

  async remove(id: string): Promise<void> {
    if (!isUuid(id)) {
      throw new NotFoundError("Lançamento não encontrado.");
    }

    const { data, error } = await this.client
      .from("transactions")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) {
      throw new DatabaseError();
    }
    if (!data || data.length === 0) {
      throw new NotFoundError("Lançamento não encontrado.");
    }
  }

  async list(filter: TransactionListFilter): Promise<readonly Transaction[]> {
    if (filter.categoryId !== undefined && !isUuid(filter.categoryId)) {
      return [];
    }

    let startIso: string | undefined;
    let endIso: string | undefined;

    if (filter.period !== undefined) {
      const { year, month } = filter.period;
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      startIso = CalendarDate.of(year, month, 1).toISO();
      endIso = CalendarDate.of(year, month, lastDay).toISO();
    } else if (filter.year !== undefined) {
      startIso = CalendarDate.of(filter.year, 1, 1).toISO();
      endIso = CalendarDate.of(filter.year, 12, 31).toISO();
    }

    const rows: TransactionRow[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      let query = this.client
        .from("transactions")
        .select<string, TransactionRow>(TRANSACTION_COLUMNS);

      if (startIso !== undefined && endIso !== undefined) {
        query = query.gte("occurred_on", startIso).lte("occurred_on", endIso);
      }

      if (filter.type !== undefined) {
        query = query.eq("type", filter.type);
      }
      if (filter.categoryId !== undefined) {
        query = query.eq("category_id", filter.categoryId);
      }

      const { data, error } = await query
        .order("occurred_on", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (error) {
        throw new DatabaseError();
      }

      const page = data ?? [];
      rows.push(...page);

      if (page.length < PAGE_SIZE) {
        break;
      }
    }

    if (rows.length === 0) {
      return [];
    }

    const categoriesById = await this.loadCategoryMap();
    return rows.map((row) => {
      const category = categoriesById.get(row.category_id);
      if (!category) {
        throw new DatabaseError();
      }
      return toTransaction(row, category);
    });
  }

  async getMonthlyTotals(year: number): Promise<readonly MonthlyTotals[]> {
    const { data, error } = await this.client.rpc("get_monthly_totals", {
      p_year: year,
    });

    if (error) {
      throw new DatabaseError();
    }

    return ((data ?? []) as MonthlyTotalsRow[]).map((row) =>
      toMonthlyTotals(row, year),
    );
  }

  async getTotalsByCategory(
    period: CompetencePeriod,
    type: TransactionType,
  ): Promise<readonly CategoryTotal[]> {
    const { data, error } = await this.client.rpc("get_totals_by_category", {
      p_year: period.year,
      p_month: period.month,
      p_type: type,
    });

    if (error) {
      throw new DatabaseError();
    }

    const rows = (data ?? []) as CategoryTotalRow[];
    if (rows.length === 0) {
      return [];
    }

    const categoriesById = await this.loadCategoryMap();
    return rows.map((row) => {
      const category = categoriesById.get(row.category_id);
      if (!category) {
        throw new DatabaseError();
      }
      return toCategoryTotal(row, category);
    });
  }

  private async loadCategoryMap(): Promise<Map<string, Category>> {
    const categories = await this.categoryRepository.findAll();
    return new Map(categories.map((category) => [category.id, category]));
  }
}