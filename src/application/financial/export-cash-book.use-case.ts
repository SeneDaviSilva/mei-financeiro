import type { TransactionReadRepository } from "../../domain/financial/repositories/transaction.repository";
import type { ProfileRepository } from "../../domain/identity/repositories/profile.repository";
import { BusinessRuleViolationError } from "../../domain/shared/errors/domain.error";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import type { ExportedFile, IReportExporter } from "../ports/report-exporter.port";

export interface ExportCashBookInput {
  /** De 1 a 12. */
  readonly month: number;
  readonly year: number;
}

export class ExportCashBookUseCase {
  private readonly transactions: TransactionReadRepository;
  private readonly profiles: ProfileRepository;
  private readonly exporter: IReportExporter;

  constructor(
    transactions: TransactionReadRepository,
    profiles: ProfileRepository,
    exporter: IReportExporter,
  ) {
    this.transactions = transactions;
    this.profiles = profiles;
    this.exporter = exporter;
  }

  async execute(input: ExportCashBookInput): Promise<ExportedFile> {
    const period = CompetencePeriod.of(input.month, input.year);

    const [transactions, profile] = await Promise.all([
      this.transactions.list({ period }),
      this.profiles.find(),
    ]);
    if (!profile) {
      throw new BusinessRuleViolationError(
        "Preencha o perfil do negócio nas configurações antes de exportar o relatório.",
      );
    }

    // O repositório devolve do mais recente ao mais antigo; o livro-caixa é cronológico.
    const ordered = [...transactions].sort((a, b) => a.date.compareTo(b.date));

    const totalIncome = Money.sum(
      ordered.filter((transaction) => transaction.isIncome()).map((transaction) => transaction.amount),
    );
    const totalExpense = Money.sum(
      ordered.filter((transaction) => transaction.isExpense()).map((transaction) => transaction.amount),
    );

    return this.exporter.exportCashBook({
      businessName: profile.businessName,
      cnpj: profile.cnpj,
      period,
      rows: ordered.map((transaction) => ({
        date: transaction.date,
        description: transaction.description,
        categoryName: transaction.category.name,
        type: transaction.type,
        amount: transaction.amount,
      })),
      totalIncome,
      totalExpense,
      balance: totalIncome.subtract(totalExpense),
    });
  }
}