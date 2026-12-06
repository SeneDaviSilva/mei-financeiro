import { describe, expect, it } from "vitest";
import type { CategoryDto } from "../../application/financial/financial.dto";
import {
  buildAvailableYears,
  parseCategoryIdParam,
  parseMonthParam,
  parseOptionalMonthParam,
  parseOptionalYearParam,
  parseTransactionTypeParam,
  parseYearParam,
} from "./period-params";

const categories: CategoryDto[] = [
  { id: "cat-inc-1", name: "Vendas", type: "INCOME" },
  { id: "cat-exp-1", name: "Aluguel", type: "EXPENSE" },
];

describe("period-params", () => {
  it("valida mês entre 1 e 12 e aplica fallback para valores inválidos", () => {
    expect(parseMonthParam("7", 12)).toBe(7);
    expect(parseMonthParam(["3", "9"], 12)).toBe(3);
    expect(parseMonthParam("0", 12)).toBe(12);
    expect(parseMonthParam("13", 12)).toBe(12);
    expect(parseMonthParam("abc", 12)).toBe(12);
    expect(parseMonthParam(undefined, 12)).toBe(12);
  });

  it("valida ano dentro da faixa suportada e aplica fallback caso contrário", () => {
    expect(parseYearParam("2026", 2025)).toBe(2026);
    expect(parseYearParam("1800", 2025)).toBe(2025);
    expect(parseYearParam("2500", 2025)).toBe(2025);
    expect(parseYearParam("26", 2025)).toBe(2025);
  });

  it("aceita apenas INCOME ou EXPENSE como tipo", () => {
    expect(parseTransactionTypeParam("INCOME")).toBe("INCOME");
    expect(parseTransactionTypeParam("EXPENSE")).toBe("EXPENSE");
    expect(parseTransactionTypeParam("OTHER")).toBeUndefined();
    expect(parseTransactionTypeParam(undefined)).toBeUndefined();
  });

  it("valida categoryId existente e compatível com o tipo selecionado", () => {
    expect(parseCategoryIdParam("cat-inc-1", categories)).toBe("cat-inc-1");
    expect(parseCategoryIdParam("cat-inc-1", categories, "INCOME")).toBe("cat-inc-1");
    expect(parseCategoryIdParam("cat-inc-1", categories, "EXPENSE")).toBeUndefined();
    expect(parseCategoryIdParam("inexistente", categories)).toBeUndefined();
  });

  it("monta anos disponíveis incluindo o ano selecionado fora da janela padrão", () => {
    expect(buildAvailableYears(2026, 2026)).toEqual([2027, 2026, 2025, 2024, 2023, 2022]);
    expect(buildAvailableYears(2026, 2020)).toEqual([2027, 2026, 2025, 2024, 2023, 2022, 2020]);
    expect(buildAvailableYears(2026)).toEqual([2027, 2026, 2025, 2024, 2023, 2022]);
  });

  it("aceita mês e ano opcionais sem fallback quando ausentes ou inválidos", () => {
    expect(parseOptionalMonthParam("5")).toBe(5);
    expect(parseOptionalMonthParam(undefined)).toBeUndefined();
    expect(parseOptionalMonthParam("13")).toBeUndefined();
    expect(parseOptionalYearParam("2026")).toBe(2026);
    expect(parseOptionalYearParam(undefined)).toBeUndefined();
    expect(parseOptionalYearParam("abc")).toBeUndefined();
  });
});
