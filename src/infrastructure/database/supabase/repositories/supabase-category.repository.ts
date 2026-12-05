import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category } from "../../../../domain/financial/entities/category.entity";
import type { CategoryRepository } from "../../../../domain/financial/repositories/category.repository";
import { DatabaseError } from "../database-error";
import {
  CATEGORY_COLUMNS,
  type CategoryRow,
  toCategory,
} from "../mappers/category.mapper";
import { isUuid } from "../uuid";

interface CategoryCatalog {
  readonly sorted: readonly Category[];
  readonly byId: ReadonlyMap<string, Category>;
}

export class SupabaseCategoryRepository implements CategoryRepository {
  private catalogPromise: Promise<CategoryCatalog> | null = null;

  constructor(private readonly client: SupabaseClient) {}

  async findAll(): Promise<readonly Category[]> {
    const { sorted } = await this.loadCatalog();
    return [...sorted];
  }

  async findById(id: string): Promise<Category | null> {
    if (!isUuid(id)) {
      return null;
    }

    const { byId } = await this.loadCatalog();
    return byId.get(id) ?? null;
  }

  private loadCatalog(): Promise<CategoryCatalog> {
    if (!this.catalogPromise) {
      this.catalogPromise = this.fetchCatalog().catch((err) => {
        // Não cacheia falha transitória: permite tentar novamente em chamadas futuras.
        this.catalogPromise = null;
        throw err;
      });
    }

    return this.catalogPromise;
  }

  private async fetchCatalog(): Promise<CategoryCatalog> {
    const { data, error } = await this.client
      .from("categories")
      .select<string, CategoryRow>(CATEGORY_COLUMNS);

    if (error) {
      throw new DatabaseError();
    }

    const sorted = (data ?? [])
      .map(toCategory)
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const byId = new Map(sorted.map((category) => [category.id, category]));

    return { sorted, byId };
  }
}