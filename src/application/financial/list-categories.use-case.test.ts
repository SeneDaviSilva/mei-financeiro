import { describe, expect, it } from "vitest";
import { allCategories } from "../testing/fixtures";
import { InMemoryCategoryRepository } from "../testing/in-memory-category.repository";
import { ListCategoriesUseCase } from "./list-categories.use-case";

function setup(categories = allCategories()) {
  return new ListCategoriesUseCase(new InMemoryCategoryRepository(categories));
}

async function namesOf(useCase: ListCategoriesUseCase, input?: { type?: "INCOME" | "EXPENSE" }) {
  const result = await useCase.execute(input);
  return result.map((category) => category.name);
}

describe("ListCategoriesUseCase", () => {
  it("sem filtro, devolve todas as categorias ordenadas pelo nome", async () => {
    expect(await namesOf(setup())).toEqual(["Aluguel", "Insumos", "Serviços", "Vendas"]);
  });

  it("filtra as categorias de entrada", async () => {
    expect(await namesOf(setup(), { type: "INCOME" })).toEqual(["Serviços", "Vendas"]);
  });

  it("filtra as categorias de saída", async () => {
    expect(await namesOf(setup(), { type: "EXPENSE" })).toEqual(["Aluguel", "Insumos"]);
  });

  it("devolve os dados em formato simples", async () => {
    const result = await setup().execute({ type: "EXPENSE" });
    expect(result[1]).toEqual({ id: "cat-supplies", name: "Insumos", type: "EXPENSE" });
  });

  it("devolve lista vazia se não houver categorias", async () => {
    expect(await namesOf(setup([]))).toEqual([]);
  });
});