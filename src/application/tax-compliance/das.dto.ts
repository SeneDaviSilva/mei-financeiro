import type { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import type {
  DasGuide,
  DasStatus,
} from "../../domain/tax-compliance/entities/das-guide.entity";

/*
 * Contrato de saída do contexto tax-compliance. Dados simples (texto e números),
 * sem classes do domínio. Dinheiro vai em centavos e datas em "AAAA-MM-DD".
 */
export interface DasGuideDto {
  readonly id: string;
  /** Mês de competência, de 1 a 12. */
  readonly month: number;
  readonly year: number;
  readonly amountCents: number;
  /** Vencimento, no formato "AAAA-MM-DD". */
  readonly dueDate: string;
  /** Situação na data de hoje. */
  readonly status: DasStatus;
  /** Data do pagamento, ou `null` se a guia não foi paga. */
  readonly paidOn: string | null;
}

export function toDasGuideDto(guide: DasGuide, today: CalendarDate): DasGuideDto {
  return {
    id: guide.id,
    month: guide.competence.month,
    year: guide.competence.year,
    amountCents: guide.amount.toCents(),
    dueDate: guide.dueDate.toISO(),
    status: guide.statusOn(today),
    paidOn: guide.paidOn?.toISO() ?? null,
  };
}