import { CalendarDate } from "../../../../domain/shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../../../domain/shared/value-objects/money.vo";
import { DasGuide } from "../../../../domain/tax-compliance/entities/das-guide.entity";

/** Linha da tabela `das_guides`, sem as colunas de controle. */
export interface DasGuideRow {
  readonly id: string;
  readonly competence_month: number | string;
  readonly competence_year: number | string;
  readonly amount_cents: number | string;
  /** Formato "AAAA-MM-DD". */
  readonly due_date: string;
  /** Formato "AAAA-MM-DD", ou `null` se a guia não foi paga. */
  readonly paid_on: string | null;
}

export const DAS_GUIDE_COLUMNS =
  "id,competence_month,competence_year,amount_cents,due_date,paid_on";

/** Linha para inserir. Não leva `user_id`: o banco preenche com `auth.uid()`. */
export interface DasGuideInsertRow {
  readonly id: string;
  readonly competence_month: number;
  readonly competence_year: number;
  readonly amount_cents: number;
  readonly due_date: string;
  readonly paid_on: string | null;
}

/** Campos que podem mudar: o valor (guia não paga) e a data do pagamento. */
export interface DasGuideUpdateRow {
  readonly amount_cents: number;
  readonly paid_on: string | null;
}

/** O domínio revalida competência, valor e datas. */
export function toDasGuide(row: DasGuideRow): DasGuide {
  return DasGuide.restore({
    id: row.id,
    competence: CompetencePeriod.of(Number(row.competence_month), Number(row.competence_year)),
    amount: Money.fromCents(Number(row.amount_cents)),
    dueDate: CalendarDate.fromISO(row.due_date),
    paidOn: row.paid_on === null ? null : CalendarDate.fromISO(row.paid_on),
  });
}

export function toDasGuideInsertRow(guide: DasGuide): DasGuideInsertRow {
  return {
    id: guide.id,
    competence_month: guide.competence.month,
    competence_year: guide.competence.year,
    amount_cents: guide.amount.toCents(),
    due_date: guide.dueDate.toISO(),
    paid_on: guide.paidOn?.toISO() ?? null,
  };
}

export function toDasGuideUpdateRow(guide: DasGuide): DasGuideUpdateRow {
  return {
    amount_cents: guide.amount.toCents(),
    paid_on: guide.paidOn?.toISO() ?? null,
  };
}