import type { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";

/**
 * Porta de saída para a data de hoje. O domínio e os casos de uso não leem o
 * relógio do sistema: quem implementa decide o fuso horário.
 */
export interface IClock {
  /** Data de hoje no calendário do usuário (fuso de São Paulo), e não no do servidor. */
  today(): CalendarDate;
}