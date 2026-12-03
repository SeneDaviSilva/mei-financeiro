import type { TransactionType } from "../../domain/financial/entities/category.entity";
import type { TransactionReadRepository } from "../../domain/financial/repositories/transaction.repository";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { toTransactionDto, type TransactionDto } from "./financial.dto";

export interface ListTransactionsInput {
  /** De 1 a 12. */
  readonly month: number;
  readonly year: number;
  readonly type?: TransactionType;
  readonly categoryId?: string;
}

export class ListTransactionsUseCase {
  private readonly transactions: TransactionReadRepository;

  constructor(transactions: TransactionReadRepository) {
    this.transactions = transactions;
  }

  /** Lançamentos do mês, do mais recente para o mais antigo. */
  async execute(input: ListTransactionsInput): Promise<readonly TransactionDto[]> {
    const transactions = await this.transactions.list({
      period: CompetencePeriod.of(input.month, input.year),
      type: input.type,
      categoryId: input.categoryId,
    });
    return transactions.map(toTransactionDto);
  }
}