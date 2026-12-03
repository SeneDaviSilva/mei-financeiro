import type { TransactionWriteRepository } from "../../domain/financial/repositories/transaction.repository";

export interface DeleteTransactionInput {
  readonly id: string;
}

export class DeleteTransactionUseCase {
  private readonly transactions: TransactionWriteRepository;

  constructor(transactions: TransactionWriteRepository) {
    this.transactions = transactions;
  }

  /** Lança `NotFoundError` (vindo do repositório) se o lançamento não existir. */
  async execute(input: DeleteTransactionInput): Promise<void> {
    await this.transactions.remove(input.id);
  }
}