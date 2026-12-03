import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../shared/errors/domain.error";
import { Category, type TransactionType } from "./category.entity";

describe("Category", () => {
  describe("create", () => {
    it("cria a categoria com id gerado e nome sem espaços nas pontas", () => {
      const category = Category.create({ name: "  Vendas  ", type: "INCOME" });
      expect(category.id).not.toBe("");
      expect(category.name).toBe("Vendas");
      expect(category.type).toBe("INCOME");
    });

    it("gera ids diferentes a cada criação", () => {
      const first = Category.create({ name: "Vendas", type: "INCOME" });
      const second = Category.create({ name: "Vendas", type: "INCOME" });
      expect(first.id).not.toBe(second.id);
    });
  });

  describe("restore", () => {
    it("mantém o id informado", () => {
      const category = Category.restore({ id: "cat-1", name: "Insumos", type: "EXPENSE" });
      expect(category.id).toBe("cat-1");
      expect(category.type).toBe("EXPENSE");
    });

    it.each(["", "   "])("rejeita o id %j", (id) => {
      expect(() => Category.restore({ id, name: "Insumos", type: "EXPENSE" })).toThrow(
        InvalidValueError,
      );
    });
  });

  describe("validações", () => {
    it.each(["", "   "])("rejeita o nome em branco %j", (name) => {
      expect(() => Category.create({ name, type: "INCOME" })).toThrow(InvalidValueError);
    });

    it("aceita nome com 60 caracteres e rejeita com 61", () => {
      expect(() => Category.create({ name: "a".repeat(60), type: "INCOME" })).not.toThrow();
      expect(() => Category.create({ name: "a".repeat(61), type: "INCOME" })).toThrow(
        InvalidValueError,
      );
    });

    it("rejeita um tipo desconhecido", () => {
      const invalidType = "OTHER" as unknown as TransactionType;
      expect(() => Category.create({ name: "Outros", type: invalidType })).toThrow(
        InvalidValueError,
      );
    });
  });

  describe("rename", () => {
    it("troca o nome removendo espaços nas pontas", () => {
      const category = Category.create({ name: "Vendas", type: "INCOME" });
      category.rename("  Serviços  ");
      expect(category.name).toBe("Serviços");
    });

    it("rejeita nome inválido e mantém o anterior", () => {
      const category = Category.create({ name: "Vendas", type: "INCOME" });
      expect(() => category.rename("   ")).toThrow(InvalidValueError);
      expect(category.name).toBe("Vendas");
    });
  });

  describe("equals", () => {
    it("compara pelo id, não pelo conteúdo", () => {
      const a = Category.restore({ id: "cat-1", name: "Vendas", type: "INCOME" });
      const sameId = Category.restore({ id: "cat-1", name: "Outro nome", type: "INCOME" });
      const otherId = Category.restore({ id: "cat-2", name: "Vendas", type: "INCOME" });
      expect(a.equals(sameId)).toBe(true);
      expect(a.equals(otherId)).toBe(false);
    });
  });
});