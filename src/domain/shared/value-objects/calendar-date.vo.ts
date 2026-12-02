import { InvalidValueError } from "../errors/domain.error";
import { CompetencePeriod } from "./competence-period.vo";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Último dia do mês. O dia 0 do mês seguinte, em UTC, não sofre influência do fuso local. */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Data de calendário (dia/mês/ano), imutável e sem fuso horário.
 * Corresponde ao tipo `date` do Postgres e ao formato "AAAA-MM-DD".
 */
export class CalendarDate {
  private readonly _day: number;
  private readonly _period: CompetencePeriod;

  private constructor(day: number, period: CompetencePeriod) {
    if (!Number.isInteger(day) || day < 1 || day > daysInMonth(period.year, period.month)) {
      throw new InvalidValueError("Dia inválido para o mês informado.");
    }
    this._day = day;
    this._period = period;
    Object.freeze(this);
  }

  static of(year: number, month: number, day: number): CalendarDate {
    // CompetencePeriod valida mês e ano; o construtor valida o dia.
    return new CalendarDate(day, CompetencePeriod.of(month, year));
  }

  /** Aceita apenas "AAAA-MM-DD", por exemplo "2026-12-02". */
  static fromISO(value: string): CalendarDate {
    const match = ISO_DATE.exec(value);
    if (!match) {
      throw new InvalidValueError("Data inválida: use o formato AAAA-MM-DD.");
    }
    return CalendarDate.of(Number(match[1]), Number(match[2]), Number(match[3]));
  }

  get year(): number {
    return this._period.year;
  }

  get month(): number {
    return this._period.month;
  }

  get day(): number {
    return this._day;
  }

  toCompetencePeriod(): CompetencePeriod {
    return this._period;
  }

  compareTo(other: CalendarDate): -1 | 0 | 1 {
    const byPeriod = this._period.compareTo(other._period);
    if (byPeriod !== 0) return byPeriod;
    if (this._day < other._day) return -1;
    if (this._day > other._day) return 1;
    return 0;
  }

  equals(other: CalendarDate): boolean {
    return this.compareTo(other) === 0;
  }

  /** Ex.: "2026-12-02". */
  toISO(): string {
    const month = String(this.month).padStart(2, "0");
    const day = String(this._day).padStart(2, "0");
    return `${this.year}-${month}-${day}`;
  }

  /** Ex.: "02/12/2026". */
  toString(): string {
    const month = String(this.month).padStart(2, "0");
    const day = String(this._day).padStart(2, "0");
    return `${day}/${month}/${this.year}`;
  }
}