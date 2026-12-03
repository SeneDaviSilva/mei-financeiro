import type { CategoryRepository } from "../../domain/financial/repositories/category.repository";
import type { TransactionWriteRepository } from "../../domain/financial/repositories/transaction.repository";
import { NotFoundError } from "../../domain/shared/errors/domain.error";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import { toTransactionDto, type TransactionDto } from "./financial.dto";

/** O tipo (entrada ou saída) não muda: para isso, exclua o lançamento e crie outro. */
export interface UpdateTransactionInput {
  readonly id: string;
  /** Valor em centavos, maior que zero. */
  readonly amountCents: number;
  /** Formato "AAAA-MM-DD". */
  readonly date: string;
  readonly description: string;
  readonly categoryId: string;
}

export class UpdateTransactionUseCase {
  private readonly transactions: TransactionWriteRepository;
  private readonly categories: CategoryRepository;

  constructor(transactions: TransactionWriteRepository, categories: CategoryRepository) {
    this.transactions = transactions;
    this.categories = categories;
  }

  async execute(input: UpdateTransactionInput): Promise<TransactionDto> {
    // Valores e data são validados antes de qualquer consulta ao banco.
    const amount = Money.fromCents(input.amountCents);
    const date = CalendarDate.fromISO(input.date);

    const [transaction, category] = await Promise.all([
      this.transactions.findById(input.id),
      this.categories.findById(input.categoryId),
    ]);
    if (!transaction) {
      throw new NotFoundError("Lançamento não encontrado.");
    }
    if (!category) {
      throw new NotFoundError("Categoria não encontrada.");
    }

    // As alterações acontecem só em memória. Se alguma falhar, nada foi salvo.
    transaction.updateAmount(amount);
    transaction.changeDate(date);
    transaction.changeDescription(input.description);
    transaction.reclassify(category);

    await this.transactions.update(transaction);
    return toTransactionDto(transaction);
  }
}