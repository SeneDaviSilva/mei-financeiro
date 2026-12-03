import type { TransactionType } from "../../domain/financial/entities/category.entity";
import type { Cnpj } from "../../domain/identity/value-objects/cnpj.vo";
import type { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import type { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import type { Money } from "../../domain/shared/value-objects/money.vo";

/** Uma linha do livro-caixa. O valor é sempre positivo; o sinal vem de `type`. */
export interface CashBookReportRow {
  readonly date: CalendarDate;
  readonly description: string;
  readonly categoryName: string;
  readonly type: TransactionType;
  readonly amount: Money;
}

/** Dados do livro-caixa de um mês, já calculados e prontos para serem desenhados. */
export interface CashBookReport {
  readonly businessName: string;
  /** `null` se o usuário não informou o CNPJ. */
  readonly cnpj: Cnpj | null;
  readonly period: CompetencePeriod;
  /**
   * Em ordem cronológica, da data mais antiga para a mais recente. Pode estar
   * vazia: um mês sem lançamentos continua sendo um relatório válido.
   */
  readonly rows: readonly CashBookReportRow[];
  readonly totalIncome: Money;
  readonly totalExpense: Money;
  /** Entradas menos saídas. Pode ser negativo. */
  readonly balance: Money;
}

/** Arquivo gerado por um exportador, pronto para ser entregue ao usuário. */
export interface ExportedFile {
  /** Nome com extensão. Ex.: "livro-caixa-2026-12.xlsx". */
  readonly fileName: string;
  /** Tipo MIME do conteúdo, para o cabeçalho do download. */
  readonly mimeType: string;
  readonly content: Uint8Array;
}

/**
 * Porta de saída para a geração de relatórios. A implementação concreta (por
 * exemplo, uma planilha .xlsx) fica na infraestrutura; os casos de uso conhecem
 * só este contrato.
 */
export interface IReportExporter {
  /** Gera o arquivo do livro-caixa. Um relatório sem linhas gera um arquivo válido, só com cabeçalho e totais. */
  exportCashBook(report: CashBookReport): Promise<ExportedFile>;
}