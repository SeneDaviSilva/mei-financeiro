import { describe, expect, it } from "vitest";
import { parseBrlToCents, positiveMoneyCentsSchema } from "./money-input.schema";

describe("parseBrlToCents", () => {
  const validCases: [string, number][] = [
    ["12,34", 1234],
    ["12,5", 1250],
    ["19,99", 1999],
    ["0,01", 1],
    ["12", 1200],
    ["1.234,56", 123_456],
    ["81.000,00", 8_100_000],
    ["81000", 8_100_000],
    ["81.000", 8_100_000],
    ["1.500", 150_000],
    ["12.345", 1_234_500],
    ["12.34", 1234],
    ["12.5", 1250],
    ["R$ 75,90", 7590],
    ["R$\u00a075,90", 7590],
    ["R$75,90", 7590],
    ["  12,34  ", 1234],
    ["007,50", 750],
    ["00,50", 50],
    ["0,00", 0],
    ["9999999999999,99", 999_999_999_999_999],
  ];

  it.each(validCases)("converte %j em %i centavos", (raw, expected) => {
    expect(parseBrlToCents(raw)).toBe(expected);
  });

  const invalidCases = [
    "",
    "   ",
    "R$",
    "-10,00",
    "+10,00",
    "12,345",
    "12.34,56",
    "1.2.3",
    "1234.567",
    "12,",
    ",50",
    "12 34",
    "abc",
    "10000000000000,00",
  ];

  it.each(invalidCases)("recusa %j", (raw) => {
    expect(parseBrlToCents(raw)).toBeNull();
  });
});

describe("positiveMoneyCentsSchema", () => {
  const schema = positiveMoneyCentsSchema("obrigatório", "deve ser positivo");

  it("converte um valor válido em centavos", () => {
    const result = schema.safeParse("12,34");

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe(1234);
    }
  });

  it.each(["", "   ", 123, null, undefined])("usa a mensagem de obrigatório para %j", (value) => {
    const result = schema.safeParse(value);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("obrigatório");
    }
  });

  it("usa a mensagem de positivo para zero", () => {
    const result = schema.safeParse("0,00");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("deve ser positivo");
    }
  });

  it.each(["abc", "-10,00", "12,345"])("recusa o formato inválido %j", (value) => {
    expect(schema.safeParse(value).success).toBe(false);
  });
});