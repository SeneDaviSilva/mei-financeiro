import type { TransactionType } from "../../domain/financial/entities/category.entity";
import { Transaction } from "../../domain/financial/entities/transaction.entity";
import type {
  CategoryTotal,
  MonthlyTotals,
  TransactionListFilter,
  TransactionRepository,
} from "../../domain/financial/repositories/transaction.repository";
import { NotFoundError } from "../../domain/shared/errors/domain.error";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";

/** Reconstrói a entidade, como o mapper faz ao ler do banco: cada leitura devolve um objeto novo. */
function cloneTransaction(transaction: Transaction): Transaction {
  return Transaction.restore({
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    date: transaction.date,
    description: transaction.description,
    category: transaction.category,
  });
}

/** Repositório de lançamentos em memória, para testes. Não é código de produção. */
export class InMemoryTransactionRepository implements TransactionRepository {
  private readonly items = new Map<string, Transaction>();

  /** Preenche o repositório direto, sem passar pelos casos de uso. */
  seed(...transactions: Transaction[]): void {
    for (const transaction of transactions) {
      this.items.set(transaction.id, cloneTransaction(transaction));
    }
  }

  /** Tudo o que está guardado, para conferir o resultado nos testes. */
  all(): readonly Transaction[] {
    return [...this.items.values()].map(cloneTransaction);
  }

  async findById(id: string): Promise<Transaction | null> {
    const found = this.items.get(id);
    return found ? cloneTransaction(found) : null;
  }

  async add(transaction: Transaction): Promise<void> {
    this.items.set(transaction.id, cloneTransaction(transaction));
  }

  async update(transaction: Transaction): Promise<void> {
    if (!this.items.has(transaction.id)) {
      throw new NotFoundError("Lançamento não encontrado.");
    }
    this.items.set(transaction.id, cloneTransaction(transaction));
  }

  async remove(id: string): Promise<void> {
    if (!this.items.delete(id)) {
      throw new NotFoundError("Lançamento não encontrado.");
    }
  }

  async list(filter: TransactionListFilter): Promise<readonly Transaction[]> {
    return [...this.items.values()]
      .filter((transaction) => {
        if (filter.period !== undefined) {
          return transaction.competence.equals(filter.period);
        }
        if (filter.year !== undefined) {
          return transaction.competence.year === filter.year;
        }
        return true;
      })
      .filter((transaction) => filter.type === undefined || transaction.type === filter.type)
      .filter(
        (transaction) =>
          filter.categoryId === undefined || transaction.category.id === filter.categoryId,
      )
      .sort((a, b) => b.date.compareTo(a.date))
      .map(cloneTransaction);
  }

  async getMonthlyTotals(year: number): Promise<readonly MonthlyTotals[]> {
    const byMonth = new Map<number, { income: Money; expense: Money }>();

    for (const transaction of this.items.values()) {
      if (transaction.competence.year !== year) continue;
      const month = transaction.competence.month;
      const current = byMonth.get(month) ?? { income: Money.zero(), expense: Money.zero() };
      byMonth.set(
        month,
        transaction.isIncome()
          ? { ...current, income: current.income.add(transaction.amount) }
          : { ...current, expense: current.expense.add(transaction.amount) },
      );
    }

    // Só os meses com movimento, em ordem cronológica, como o contrato exige.
    return [...byMonth.entries()]
      .sort(([monthA], [monthB]) => monthA - monthB)
      .map(([month, totals]) => ({ period: CompetencePeriod.of(month, year), ...totals }));
  }

  async getTotalsByCategory(
    period: CompetencePeriod,
    type: TransactionType,
  ): Promise<readonly CategoryTotal[]> {
    const byCategory = new Map<string, CategoryTotal>();

    for (const transaction of this.items.values()) {
      if (transaction.type !== type || !transaction.competence.equals(period)) continue;
      const current = byCategory.get(transaction.category.id);
      byCategory.set(transaction.category.id, {
        category: transaction.category,
        total: (current?.total ?? Money.zero()).add(transaction.amount),
      });
    }

    // Do maior para o menor valor, como o contrato exige.
    return [...byCategory.values()].sort((a, b) => b.total.compareTo(a.total));
  }
}