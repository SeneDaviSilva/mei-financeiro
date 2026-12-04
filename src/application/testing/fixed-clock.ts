import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import type { IClock } from "../ports/clock.port";

/** Relógio de teste: sempre devolve a mesma data ("AAAA-MM-DD"). Não é código de produção. */
export class FixedClock implements IClock {
  private readonly current: CalendarDate;

  constructor(isoDate: string) {
    this.current = CalendarDate.fromISO(isoDate);
  }

  today(): CalendarDate {
    return this.current;
  }
}