import type { Category } from "../../domain/financial/entities/category.entity";
import type { CategoryRepository } from "../../domain/financial/repositories/category.repository";

/** Catálogo de categorias em memória, para testes. Não é código de produção. */
export class InMemoryCategoryRepository implements CategoryRepository {
  private readonly items = new Map<string, Category>();

  constructor(categories: readonly Category[] = []) {
    for (const category of categories) {
      this.items.set(category.id, category);
    }
  }

  async findAll(): Promise<readonly Category[]> {
    return [...this.items.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  async findById(id: string): Promise<Category | null> {
    return this.items.get(id) ?? null;
  }
}