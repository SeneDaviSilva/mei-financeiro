import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import { DasGuide } from "../../domain/tax-compliance/entities/das-guide.entity";

export interface DasGuideOptions {
  /** Padrão: 7000 (R$ 70,00). */
  readonly amountCents?: number;
  /** Data do pagamento ("AAAA-MM-DD"). Sem ela, a guia fica pendente. */
  readonly paidOn?: string | null;
}

/** Guia com id fixo e vencimento padrão (dia 20 do mês seguinte). Não é código de produção. */
export function dasGuide(
  id: string,
  month: number,
  year: number,
  options: DasGuideOptions = {},
): DasGuide {
  const competence = CompetencePeriod.of(month, year);
  return DasGuide.restore({
    id,
    competence,
    amount: Money.fromCents(options.amountCents ?? 7_000),
    dueDate: DasGuide.defaultDueDate(competence),
    paidOn: options.paidOn ? CalendarDate.fromISO(options.paidOn) : null,
  });
}