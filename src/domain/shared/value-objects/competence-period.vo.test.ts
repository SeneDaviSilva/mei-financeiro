import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../errors/domain.error";
import { CompetencePeriod } from "./competence-period.vo";

describe("CompetencePeriod", () => {
  describe("of", () => {
    it("guarda mês e ano", () => {
      const period = CompetencePeriod.of(11, 2026);
      expect(period.month).toBe(11);
      expect(period.year).toBe(2026);
    });

    it.each([0, 13, -1, 1.5, Number.NaN])("rejeita o mês %s", (month) => {
      expect(() => CompetencePeriod.of(month, 2026)).toThrow(InvalidValueError);
    });

    it.each([1899, 10_000, 2026.5, Number.NaN])("rejeita o ano %s", (year) => {
      expect(() => CompetencePeriod.of(1, year)).toThrow(InvalidValueError);
    });

    it("aceita os limites de mês e de ano", () => {
      expect(() => CompetencePeriod.of(1, 1900)).not.toThrow();
      expect(() => CompetencePeriod.of(12, 9999)).not.toThrow();
    });

    it("é imutável", () => {
      expect(Object.isFrozen(CompetencePeriod.of(1, 2026))).toBe(true);
    });
  });

  describe("fromDate", () => {
    it("usa o mês e o ano no fuso local", () => {
      // O construtor com números usa o fuso local, então o teste não depende da máquina.
      const period = CompetencePeriod.fromDate(new Date(2026, 11, 2));
      expect(period.month).toBe(12);
      expect(period.year).toBe(2026);
    });

    it("rejeita data inválida", () => {
      expect(() => CompetencePeriod.fromDate(new Date("invalid"))).toThrow(InvalidValueError);
    });
  });

  describe("allOfYear", () => {
    it("devolve os 12 meses do ano, de janeiro a dezembro", () => {
      const periods = CompetencePeriod.allOfYear(2026);
      expect(periods).toHaveLength(12);
      expect(periods.map((period) => period.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      expect(periods.every((period) => period.year === 2026)).toBe(true);
    });
  });

  describe("next e previous", () => {
    it("avança dentro do ano e na virada de dezembro", () => {
      expect(CompetencePeriod.of(11, 2026).next().equals(CompetencePeriod.of(12, 2026))).toBe(true);
      expect(CompetencePeriod.of(12, 2026).next().equals(CompetencePeriod.of(1, 2027))).toBe(true);
    });

    it("volta dentro do ano e na virada de janeiro", () => {
      expect(CompetencePeriod.of(5, 2026).previous().equals(CompetencePeriod.of(4, 2026))).toBe(true);
      expect(CompetencePeriod.of(1, 2026).previous().equals(CompetencePeriod.of(12, 2025))).toBe(true);
    });

    it("rejeita sair do intervalo de anos suportado", () => {
      expect(() => CompetencePeriod.of(12, 9999).next()).toThrow(InvalidValueError);
      expect(() => CompetencePeriod.of(1, 1900).previous()).toThrow(InvalidValueError);
    });
  });

  describe("comparação", () => {
    it("compareTo ordena por ano e depois por mês", () => {
      expect(CompetencePeriod.of(12, 2025).compareTo(CompetencePeriod.of(1, 2026))).toBe(-1);
      expect(CompetencePeriod.of(1, 2026).compareTo(CompetencePeriod.of(12, 2025))).toBe(1);
      expect(CompetencePeriod.of(3, 2026).compareTo(CompetencePeriod.of(7, 2026))).toBe(-1);
      expect(CompetencePeriod.of(3, 2026).compareTo(CompetencePeriod.of(3, 2026))).toBe(0);
    });

    it("equals compara pelo valor", () => {
      expect(CompetencePeriod.of(3, 2026).equals(CompetencePeriod.of(3, 2026))).toBe(true);
      expect(CompetencePeriod.of(3, 2026).equals(CompetencePeriod.of(4, 2026))).toBe(false);
      expect(CompetencePeriod.of(3, 2026).equals(CompetencePeriod.of(3, 2027))).toBe(false);
    });
  });

  describe("toString", () => {
    it("formata como MM/AAAA", () => {
      expect(CompetencePeriod.of(1, 2026).toString()).toBe("01/2026");
      expect(CompetencePeriod.of(11, 2026).toString()).toBe("11/2026");
    });
  });
});