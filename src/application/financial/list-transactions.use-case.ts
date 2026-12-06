import type { TransactionType } from "../../domain/financial/entities/category.entity";
import type { TransactionReadRepository } from "../../domain/financial/repositories/transaction.repository";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { toTransactionDto, type TransactionDto } from "./financial.dto";

export interface ListTransactionsInput {
  /** De 1 a 12. Omita para listar todos os meses. */
  readonly month?: number;
  /** Ano com 4 dígitos. Omita para listar todos os anos. */
  readonly year?: number;
  readonly type?: TransactionType;
  readonly categoryId?: string;
}

export class ListTransactionsUseCase {
  private readonly transactions: TransactionReadRepository;

  constructor(transactions: TransactionReadRepository) {
    this.transactions = transactions;
  }

  /** Lançamentos do filtro informado (ou todo o histórico), do mais recente para o mais antigo. */
  async execute(input: ListTransactionsInput = {}): Promise<readonly TransactionDto[]> {
    let period: CompetencePeriod | undefined;
    let year: number | undefined;

    if (input.month !== undefined) {
      if (input.year === undefined) {
        throw new InvalidValueError("Informe o ano ao filtrar por mês.");
      }
      period = CompetencePeriod.of(input.month, input.year);
    } else if (input.year !== undefined) {
      // Reaproveita a validação de faixa de ano do domínio.
      CompetencePeriod.of(1, input.year);
      year = input.year;
    }

    const transactions = await this.transactions.list({
      period,
      year,
      type: input.type,
      categoryId: input.categoryId,
    });
    return transactions.map(toTransactionDto);
  }
}