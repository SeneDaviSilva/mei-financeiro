import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../shared/errors/domain.error";
import { Money } from "../../shared/value-objects/money.vo";
import {
  DEFAULT_WARNING_THRESHOLD,
  EXCESS_TOLERANCE_RATE,
  MeiRevenueThermometerService,
} from "./mei-thermometer.service";

// Teto de R$ 81.000,00, em centavos.
const CEILING = Money.fromCents(8_100_000);
const service = new MeiRevenueThermometerService();

function evaluate(revenueCents: number) {
  return service.evaluate(Money.fromCents(revenueCents), CEILING);
}

describe("MeiRevenueThermometerService", () => {
  it("usa 80% como limite de alerta e 20% como tolerância de excesso", () => {
    expect(DEFAULT_WARNING_THRESHOLD).toBe(0.8);
    expect(EXCESS_TOLERANCE_RATE).toBe(0.2);
  });

  describe("classificação", () => {
    it("sem receita: SAFE, com o teto inteiro disponível", () => {
      const reading = evaluate(0);
      expect(reading.status).toBe("SAFE");
      expect(reading.remaining.equals(CEILING)).toBe(true);
      expect(reading.excess.isZero()).toBe(true);
      expect(reading.usageRatio).toBe(0);
      expect(reading.exceedsTolerance).toBe(false);
    });

    it("R$ 10.000,00: SAFE, com o restante calculado", () => {
      const reading = evaluate(1_000_000);
      expect(reading.status).toBe("SAFE");
      expect(reading.remaining.toCents()).toBe(7_100_000);
      expect(reading.usageRatio).toBeCloseTo(1_000_000 / 8_100_000, 10);
    });

    it("1 centavo abaixo de 80% do teto: SAFE", () => {
      expect(evaluate(6_479_999).status).toBe("SAFE");
    });

    it("exatamente 80% do teto: WARNING", () => {
      expect(evaluate(6_480_000).status).toBe("WARNING");
    });

    it("exatamente no teto: WARNING, e não EXCEEDED", () => {
      const reading = evaluate(8_100_000);
      expect(reading.status).toBe("WARNING");
      expect(reading.remaining.isZero()).toBe(true);
      expect(reading.excess.isZero()).toBe(true);
      expect(reading.usageRatio).toBe(1);
      expect(reading.exceedsTolerance).toBe(false);
    });

    it("1 centavo acima do teto: EXCEEDED, ainda dentro da tolerância", () => {
      const reading = evaluate(8_100_001);
      expect(reading.status).toBe("EXCEEDED");
      expect(reading.excess.toCents()).toBe(1);
      expect(reading.remaining.isZero()).toBe(true);
      expect(reading.exceedsTolerance).toBe(false);
    });
  });

  describe("tolerância de 20%", () => {
    it("no limite da tolerância (R$ 97.200,00): EXCEEDED, mas sem passar dela", () => {
      const reading = evaluate(9_720_000);
      expect(reading.status).toBe("EXCEEDED");
      expect(reading.excess.toCents()).toBe(1_620_000);
      expect(reading.exceedsTolerance).toBe(false);
    });

    it("1 centavo acima da tolerância: passou dela", () => {
      const reading = evaluate(9_720_001);
      expect(reading.status).toBe("EXCEEDED");
      expect(reading.exceedsTolerance).toBe(true);
    });
  });

  describe("resultado", () => {
    it("devolve a receita acumulada e o teto usados no cálculo", () => {
      const reading = evaluate(2_000_000);
      expect(reading.accumulatedRevenue.toCents()).toBe(2_000_000);
      expect(reading.ceiling.equals(CEILING)).toBe(true);
    });

    it("usa o teto informado, e não um valor fixo", () => {
      const smallCeiling = Money.fromCents(100_000);
      expect(service.evaluate(Money.fromCents(79_999), smallCeiling).status).toBe("SAFE");
      expect(service.evaluate(Money.fromCents(80_000), smallCeiling).status).toBe("WARNING");
      expect(service.evaluate(Money.fromCents(100_001), smallCeiling).status).toBe("EXCEEDED");
    });
  });

  describe("entradas inválidas", () => {
    it("rejeita teto zero ou negativo", () => {
      expect(() => service.evaluate(Money.fromCents(100), Money.zero())).toThrow(
        InvalidValueError,
      );
      expect(() => service.evaluate(Money.fromCents(100), Money.fromCents(-1))).toThrow(
        InvalidValueError,
      );
    });

    it("rejeita receita acumulada negativa", () => {
      expect(() => service.evaluate(Money.fromCents(-1), CEILING)).toThrow(InvalidValueError);
    });
  });

  describe("limite de alerta personalizado", () => {
    it("usa o limite informado no construtor", () => {
      const half = new MeiRevenueThermometerService(0.5);
      expect(half.evaluate(Money.fromCents(4_049_999), CEILING).status).toBe("SAFE");
      expect(half.evaluate(Money.fromCents(4_050_000), CEILING).status).toBe("WARNING");
    });

    it.each([0, 1, -0.1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      "rejeita o limite %s",
      (threshold) => {
        expect(() => new MeiRevenueThermometerService(threshold)).toThrow(InvalidValueError);
      },
    );
  });
});