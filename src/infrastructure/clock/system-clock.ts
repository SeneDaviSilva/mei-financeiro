import type { IClock } from "../../application/ports/clock.port";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";

export const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";

const DATE_PARTS_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: SAO_PAULO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function extractDatePart(
  parts: readonly Intl.DateTimeFormatPart[],
  type: "year" | "month" | "day",
): number {
  const raw = parts.find((part) => part.type === type)?.value;
  return Number(raw);
}

/**
 * Implementação de `IClock` baseada no relógio do sistema, convertendo o
 * instante atual para a data de calendário no fuso horário de São Paulo.
 */
export class SystemClock implements IClock {
  constructor(private readonly now: () => Date = () => new Date()) {}

  today(): CalendarDate {
    const instant = this.now();
    if (Number.isNaN(instant.getTime())) {
      throw new InvalidValueError("Data do relógio inválida.");
    }

    const parts = DATE_PARTS_FORMATTER.formatToParts(instant);
    const year = extractDatePart(parts, "year");
    const month = extractDatePart(parts, "month");
    const day = extractDatePart(parts, "day");

    return CalendarDate.of(year, month, day);
  }
}