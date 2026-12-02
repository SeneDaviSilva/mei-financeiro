import { Category } from "../entities/category.entity";

/** Catálogo de categorias (somente leitura). */
export interface CategoryRepository {
  /** Todas as categorias, ordenadas pelo nome. */
  findAll(): Promise<readonly Category[]>;

  /** Retorna `null` se a categoria não existir. */
  findById(id: string): Promise<Category | null>;
}