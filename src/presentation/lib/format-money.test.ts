
import { describe, expect, it } from "vitest";

import { formatMoney } from "./format-money";

describe("formatMoney", () => {
  it("formata valores inteiros em reais", () => {
    const result = formatMoney(150000);

    expect(result).toContain("R$");
    expect(result).toContain("1.500,00");
  });

  it("formata valores com centavos", () => {
    const result = formatMoney(9999);

    expect(result).toContain("99,99");
  });

  it("formata valores negativos", () => {
    const result = formatMoney(-25000);

    expect(result).toContain("-");
    expect(result).toContain("250,00");
  });

  it("formata valores iguais a zero", () => {
    const result = formatMoney(0);

    expect(result).toContain("R$");
    expect(result).toContain("0,00");
  });
});
