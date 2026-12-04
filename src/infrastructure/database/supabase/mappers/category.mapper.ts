import {
  Category,
  type TransactionType,
} from "../../../../domain/financial/entities/category.entity";

/** Linha da tabela `categories`. */
export interface CategoryRow {
  readonly id: string;
  readonly name: string;
  readonly type: string;
}

export const CATEGORY_COLUMNS = "id,name,type";

/** O domínio revalida o tipo e o nome: um valor inesperado do banco lança `InvalidValueError`. */
export function toCategory(row: CategoryRow): Category {
  return Category.restore({
    id: row.id,
    name: row.name,
    type: row.type as TransactionType,
  });
}