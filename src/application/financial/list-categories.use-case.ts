import type { TransactionType } from "../../domain/financial/entities/category.entity";
import type { CategoryRepository } from "../../domain/financial/repositories/category.repository";
import { toCategoryDto, type CategoryDto } from "./financial.dto";

export interface ListCategoriesInput {
  /** Sem tipo, devolve todas as categorias. */
  readonly type?: TransactionType;
}

export class ListCategoriesUseCase {
  private readonly categories: CategoryRepository;

  constructor(categories: CategoryRepository) {
    this.categories = categories;
  }

  /** Categorias ordenadas pelo nome. */
  async execute(input: ListCategoriesInput = {}): Promise<readonly CategoryDto[]> {
    const categories = await this.categories.findAll();
    return categories
      .filter((category) => input.type === undefined || category.type === input.type)
      .map(toCategoryDto);
  }
}