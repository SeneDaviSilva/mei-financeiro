import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../errors/domain.error";
import { CalendarDate } from "./calendar-date.vo";
import { CompetencePeriod } from "./competence-period.vo";

describe("CalendarDate", () => {
  describe("fromISO", () => {
    it("lê o formato AAAA-MM-DD", () => {
      const date = CalendarDate.fromISO("2026-12-02");
      expect(date.year).toBe(2026);
      expect(date.month).toBe(12);
      expect(date.day).toBe(2);
    });

    it("não sofre influência do fuso horário", () => {
      // new Date("2026-12-01") é lido como UTC e vira 30/11 às 21h em São Paulo.
      expect(CalendarDate.fromISO("2026-12-01").day).toBe(1);
    });

    it.each(["2024-02-29", "2000-02-29", "2026-02-28", "2026-12-31"])("aceita %s", (value) => {
      expect(() => CalendarDate.fromISO(value)).not.toThrow();
    });

    it.each([
      "2026-02-30",
      "2026-04-31",
      "2025-02-29",
      "1900-02-29",
      "2026-13-01",
      "2026-00-10",
      "2026-12-00",
      "2026-12-32",
    ])("rejeita a data inexistente %s", (value) => {
      expect(() => CalendarDate.fromISO(value)).toThrow(InvalidValueError);
    });

    it.each(["", "2026-1-2", "02/12/2026", "2026-12-02T10:00:00Z", " 2026-12-02", "20261202"])(
      "rejeita o formato %j",
      (value) => {
        expect(() => CalendarDate.fromISO(value)).toThrow(InvalidValueError);
      },
    );
  });

  describe("of", () => {
    it("valida o dia de acordo com o mês", () => {
      expect(() => CalendarDate.of(2026, 12, 31)).not.toThrow();
      expect(() => CalendarDate.of(2026, 12, 32)).toThrow(InvalidValueError);
      expect(() => CalendarDate.of(2026, 11, 31)).toThrow(InvalidValueError);
      expect(() => CalendarDate.of(2026, 1, 1.5)).toThrow(InvalidValueError);
    });

    it("rejeita mês inválido", () => {
      expect(() => CalendarDate.of(2026, 13, 1)).toThrow(InvalidValueError);
    });

    it("é imutável", () => {
      expect(Object.isFrozen(CalendarDate.of(2026, 1, 1))).toBe(true);
    });
  });

  describe("formatação", () => {
    it("toISO completa mês e dia com zero à esquerda", () => {
      expect(CalendarDate.of(2026, 12, 2).toISO()).toBe("2026-12-02");
      expect(CalendarDate.of(2026, 1, 5).toISO()).toBe("2026-01-05");
    });

    it("toString usa o padrão brasileiro DD/MM/AAAA", () => {
      expect(CalendarDate.of(2026, 1, 5).toString()).toBe("05/01/2026");
    });
  });

  describe("toCompetencePeriod", () => {
    it("devolve o mês e o ano da data", () => {
      const period = CalendarDate.of(2026, 12, 2).toCompetencePeriod();
      expect(period.equals(CompetencePeriod.of(12, 2026))).toBe(true);
    });
  });

  describe("comparação", () => {
    it("compareTo ordena por ano, mês e dia", () => {
      const base = CalendarDate.of(2026, 6, 15);
      expect(base.compareTo(CalendarDate.of(2026, 6, 16))).toBe(-1);
      expect(base.compareTo(CalendarDate.of(2026, 7, 1))).toBe(-1);
      expect(base.compareTo(CalendarDate.of(2027, 1, 1))).toBe(-1);
      expect(base.compareTo(CalendarDate.of(2026, 6, 14))).toBe(1);
      expect(base.compareTo(CalendarDate.of(2025, 12, 31))).toBe(1);
      expect(base.compareTo(CalendarDate.of(2026, 6, 15))).toBe(0);
    });

    it("equals compara pelo valor", () => {
      expect(CalendarDate.of(2026, 6, 15).equals(CalendarDate.fromISO("2026-06-15"))).toBe(true);
      expect(CalendarDate.of(2026, 6, 15).equals(CalendarDate.of(2026, 6, 16))).toBe(false);
    });
  });
});