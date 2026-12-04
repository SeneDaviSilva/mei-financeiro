import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../../../domain/shared/errors/domain.error";
import { toCategory, type CategoryRow } from "./category.mapper";

const row: CategoryRow = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Vendas de produtos",
  type: "INCOME",
};

describe("toCategory", () => {
  it("converte a linha em entidade", () => {
    const category = toCategory(row);
    expect(category.id).toBe(row.id);
    expect(category.name).toBe("Vendas de produtos");
    expect(category.type).toBe("INCOME");
  });

  it("converte uma categoria de saída", () => {
    expect(toCategory({ ...row, type: "EXPENSE" }).type).toBe("EXPENSE");
  });

  it("rejeita o tipo em minúsculas do schema antigo", () => {
    expect(() => toCategory({ ...row, type: "income" })).toThrow(InvalidValueError);
  });

  it.each(["", "   "])("rejeita o nome em branco %j", (name) => {
    expect(() => toCategory({ ...row, name })).toThrow(InvalidValueError);
  });

  it("rejeita id em branco", () => {
    expect(() => toCategory({ ...row, id: "   " })).toThrow(InvalidValueError);
  });
});