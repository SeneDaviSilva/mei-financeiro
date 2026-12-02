import { InvalidValueError } from "../../shared/errors/domain.error";

/** Natureza de um lançamento e das categorias que o classificam. */
export type TransactionType = "INCOME" | "EXPENSE";

const NAME_MAX_LENGTH = 60;

export interface CreateCategoryProps {
  readonly name: string;
  readonly type: TransactionType;
}

export interface RestoreCategoryProps extends CreateCategoryProps {
  readonly id: string;
}

export class Category {
  private readonly _id: string;
  private _name: string;
  private readonly _type: TransactionType;

  private constructor(props: RestoreCategoryProps) {
    if (!props.id.trim()) {
      throw new InvalidValueError("Identificador da categoria inválido.");
    }
    if (props.type !== "INCOME" && props.type !== "EXPENSE") {
      throw new InvalidValueError("Tipo de categoria inválido.");
    }
    this._id = props.id;
    this._type = props.type;
    this._name = Category.normalizeName(props.name);
  }

  /** Cria uma categoria nova, com id gerado. */
  static create(props: CreateCategoryProps): Category {
    return new Category({ id: crypto.randomUUID(), ...props });
  }

  /** Reconstrói uma categoria já persistida. Os invariantes são revalidados. */
  static restore(props: RestoreCategoryProps): Category {
    return new Category(props);
  }

  get id(): string {
    return this._id;
  }

  get name(): string {
    return this._name;
  }

  get type(): TransactionType {
    return this._type;
  }

  rename(name: string): void {
    this._name = Category.normalizeName(name);
  }

  equals(other: Category): boolean {
    return this._id === other._id;
  }

  private static normalizeName(name: string): string {
    const normalized = name.trim();
    if (normalized.length === 0) {
      throw new InvalidValueError("O nome da categoria é obrigatório.");
    }
    if (normalized.length > NAME_MAX_LENGTH) {
      throw new InvalidValueError(
        `O nome da categoria deve ter no máximo ${NAME_MAX_LENGTH} caracteres.`,
      );
    }
    return normalized;
  }
}