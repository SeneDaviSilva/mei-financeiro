import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../errors/domain.error";
import { Money } from "./money.vo";

describe("Money", () => {
  describe("fromCents", () => {
    it("guarda o valor em centavos", () => {
      expect(Money.fromCents(1234).toCents()).toBe(1234);
    });

    it("aceita valor negativo (um saldo pode ser negativo)", () => {
      expect(Money.fromCents(-500).isNegative()).toBe(true);
    });

    it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
      "rejeita %s",
      (cents) => {
        expect(() => Money.fromCents(cents)).toThrow(InvalidValueError);
      },
    );

    it("normaliza -0 para 0", () => {
      expect(Object.is(Money.fromCents(-0).toCents(), 0)).toBe(true);
    });
  });

  describe("fromDecimal", () => {
    it.each([
      [12.34, 1234],
      [19.99, 1999],
      [0.1 + 0.2, 30],
      [81000, 8_100_000],
      [0, 0],
    ])("converte %s reais em %s centavos", (reais, cents) => {
      expect(Money.fromDecimal(reais).toCents()).toBe(cents);
    });

    it("arredonda meio centavo para longe do zero, sem erro de ponto flutuante", () => {
      expect(Money.fromDecimal(1.005).toCents()).toBe(101);
      expect(Money.fromDecimal(-1.005).toCents()).toBe(-101);
    });

    it("não produz -0", () => {
      expect(Object.is(Money.fromDecimal(-0.001).toCents(), 0)).toBe(true);
    });

    it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      "rejeita %s",
      (value) => {
        expect(() => Money.fromDecimal(value)).toThrow(InvalidValueError);
      },
    );
  });

  describe("operações aritméticas", () => {
    it("soma em centavos, sem o erro de 0,1 + 0,2", () => {
      const total = Money.fromDecimal(0.1).add(Money.fromDecimal(0.2));
      expect(total.toCents()).toBe(30);
      expect(total.equals(Money.fromDecimal(0.3))).toBe(true);
    });

    it("subtrai e pode resultar em valor negativo", () => {
      const result = Money.fromCents(100).subtract(Money.fromCents(250));
      expect(result.toCents()).toBe(-150);
      expect(result.isNegative()).toBe(true);
    });

    it("não altera as instâncias originais (imutabilidade)", () => {
      const a = Money.fromCents(100);
      const b = Money.fromCents(50);
      a.add(b);
      a.subtract(b);
      a.multiply(2);
      expect(a.toCents()).toBe(100);
      expect(b.toCents()).toBe(50);
      expect(Object.isFrozen(a)).toBe(true);
    });

    it("soma uma lista de valores; lista vazia resulta em zero", () => {
      const values = [Money.fromCents(100), Money.fromCents(250), Money.fromCents(50)];
      expect(Money.sum(values).toCents()).toBe(400);
      expect(Money.sum([]).isZero()).toBe(true);
    });

    it("multiplica por um fator arredondando para o centavo", () => {
      expect(Money.fromCents(10_000).multiply(0.8).toCents()).toBe(8000);
      expect(Money.fromCents(1).multiply(0.5).toCents()).toBe(1);
      expect(Money.fromCents(-1).multiply(0.5).toCents()).toBe(-1);
    });

    it("rejeita fator inválido", () => {
      expect(() => Money.fromCents(100).multiply(Number.NaN)).toThrow(InvalidValueError);
      expect(() => Money.fromCents(100).multiply(Number.POSITIVE_INFINITY)).toThrow(
        InvalidValueError,
      );
    });

    it("rejeita resultado fora do limite seguro", () => {
      const max = Money.fromCents(Number.MAX_SAFE_INTEGER);
      expect(() => max.add(Money.fromCents(1))).toThrow(InvalidValueError);
    });
  });

  describe("comparações", () => {
    const small = Money.fromCents(100);
    const large = Money.fromCents(200);

    it("compareTo retorna -1, 0 ou 1", () => {
      expect(small.compareTo(large)).toBe(-1);
      expect(large.compareTo(small)).toBe(1);
      expect(small.compareTo(Money.fromCents(100))).toBe(0);
    });

    it("equals compara pelo valor, não pela referência", () => {
      expect(small.equals(Money.fromCents(100))).toBe(true);
      expect(small.equals(large)).toBe(false);
    });

    it("operadores relacionais tratam corretamente o caso de igualdade", () => {
      const same = Money.fromCents(100);
      expect(large.isGreaterThan(small)).toBe(true);
      expect(small.isGreaterThan(same)).toBe(false);
      expect(small.isGreaterThanOrEqualTo(same)).toBe(true);
      expect(small.isLessThan(large)).toBe(true);
      expect(small.isLessThan(same)).toBe(false);
      expect(small.isLessThanOrEqualTo(same)).toBe(true);
    });

    it("isZero, isPositive e isNegative", () => {
      expect(Money.zero().isZero()).toBe(true);
      expect(Money.zero().isPositive()).toBe(false);
      expect(Money.zero().isNegative()).toBe(false);
      expect(small.isPositive()).toBe(true);
      expect(Money.fromCents(-1).isNegative()).toBe(true);
    });
  });

  describe("formatação", () => {
    it("toDecimal devolve o valor em reais", () => {
      expect(Money.fromCents(1234).toDecimal()).toBe(12.34);
    });

    it("toBRL usa o padrão brasileiro", () => {
      // O Intl usa um espaço não separável entre "R$" e o número; normalizamos antes de comparar.
      const format = (money: Money) => money.toBRL().replace(/\s/g, " ");
      expect(format(Money.fromCents(8_100_000))).toBe("R$ 81.000,00");
      expect(format(Money.fromCents(5))).toBe("R$ 0,05");
      expect(format(Money.zero())).toBe("R$ 0,00");
    });

    it("toString é igual a toBRL", () => {
      const money = Money.fromCents(123_456);
      expect(money.toString()).toBe(money.toBRL());
    });
  });
});