import type { TransactionType } from "../../domain/financial/entities/category.entity";
import { Transaction } from "../../domain/financial/entities/transaction.entity";
import type { CategoryRepository } from "../../domain/financial/repositories/category.repository";
import type { TransactionWriteRepository } from "../../domain/financial/repositories/transaction.repository";
import { NotFoundError } from "../../domain/shared/errors/domain.error";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import { toTransactionDto, type TransactionDto } from "./financial.dto";

export interface CreateTransactionInput {
  readonly type: TransactionType;
  /** Valor em centavos, maior que zero. */
  readonly amountCents: number;
  /** Formato "AAAA-MM-DD". */
  readonly date: string;
  readonly description: string;
  readonly categoryId: string;
}

export class CreateTransactionUseCase {
  private readonly transactions: TransactionWriteRepository;
  private readonly categories: CategoryRepository;

  constructor(transactions: TransactionWriteRepository, categories: CategoryRepository) {
    this.transactions = transactions;
    this.categories = categories;
  }

  async execute(input: CreateTransactionInput): Promise<TransactionDto> {
        // O formato do valor e da data é validado antes de consultar o banco.
    // Que o valor seja maior que zero é regra da entidade, aplicada mais adiante.
    const amount = Money.fromCents(input.amountCents);
    const date = CalendarDate.fromISO(input.date);

    const category = await this.categories.findById(input.categoryId);
    if (!category) {
      throw new NotFoundError("Categoria não encontrada.");
    }

    const transaction = Transaction.create({
      type: input.type,
      amount,
      date,
      description: input.description,
      category,
    });

    await this.transactions.add(transaction);
    return toTransactionDto(transaction);
  }
}