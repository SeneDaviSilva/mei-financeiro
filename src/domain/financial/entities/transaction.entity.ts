import {
  BusinessRuleViolationError,
  InvalidValueError,
} from "../../shared/errors/domain.error";
import { CalendarDate } from "../../shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../shared/value-objects/competence-period.vo";
import { Money } from "../../shared/value-objects/money.vo";
import { Category, type TransactionType } from "./category.entity";

const DESCRIPTION_MAX_LENGTH = 200;

export interface CreateTransactionProps {
  readonly type: TransactionType;
  readonly amount: Money;
  readonly date: CalendarDate;
  readonly description: string;
  readonly category: Category;
}

export interface RestoreTransactionProps extends CreateTransactionProps {
  readonly id: string;
}

/**
 * Lançamento do livro-caixa (entrada ou saída).
 * O valor é sempre positivo; o sinal vem do `type`.
 */
export class Transaction {
  private readonly _id: string;
  private readonly _type: TransactionType;
  private _amount: Money;
  private _date: CalendarDate;
  private _description: string;
  private _category: Category;

  private constructor(props: RestoreTransactionProps) {
    if (!props.id.trim()) {
      throw new InvalidValueError("Identificador da transação inválido.");
    }
    Transaction.assertPositiveAmount(props.amount);
    Transaction.assertCategoryMatchesType(props.type, props.category);

    this._id = props.id;
    this._type = props.type;
    this._amount = props.amount;
    this._date = props.date;
    this._description = Transaction.normalizeDescription(props.description);
    this._category = props.category;
  }

  /** Cria um lançamento novo, com id gerado. */
  static create(props: CreateTransactionProps): Transaction {
    return new Transaction({ id: crypto.randomUUID(), ...props });
  }

  /** Reconstrói um lançamento já persistido. Os invariantes são revalidados. */
  static restore(props: RestoreTransactionProps): Transaction {
    return new Transaction(props);
  }

  get id(): string {
    return this._id;
  }

  get type(): TransactionType {
    return this._type;
  }

  get amount(): Money {
    return this._amount;
  }

  get date(): CalendarDate {
    return this._date;
  }

  get description(): string {
    return this._description;
  }

  get category(): Category {
    return this._category;
  }

  /** Mês/ano de competência, derivado da data do lançamento. */
  get competence(): CompetencePeriod {
    return this._date.toCompetencePeriod();
  }

  isIncome(): boolean {
    return this._type === "INCOME";
  }

  isExpense(): boolean {
    return this._type === "EXPENSE";
  }

  updateAmount(amount: Money): void {
    Transaction.assertPositiveAmount(amount);
    this._amount = amount;
  }

  changeDate(date: CalendarDate): void {
    this._date = date;
  }

  changeDescription(description: string): void {
    this._description = Transaction.normalizeDescription(description);
  }

  /** Move o lançamento para outra categoria, desde que seja do mesmo tipo. */
  reclassify(category: Category): void {
    Transaction.assertCategoryMatchesType(this._type, category);
    this._category = category;
  }

  equals(other: Transaction): boolean {
    return this._id === other._id;
  }

  private static assertPositiveAmount(amount: Money): void {
    if (!amount.isPositive()) {
      throw new InvalidValueError("O valor da transação deve ser maior que zero.");
    }
  }

  private static assertCategoryMatchesType(type: TransactionType, category: Category): void {
    if (category.type !== type) {
      throw new BusinessRuleViolationError(
        type === "INCOME"
          ? "Uma entrada precisa de uma categoria de entrada."
          : "Uma saída precisa de uma categoria de saída.",
      );
    }
  }

  private static normalizeDescription(description: string): string {
    const normalized = description.trim();
    if (normalized.length === 0) {
      throw new InvalidValueError("A descrição da transação é obrigatória.");
    }
    if (normalized.length > DESCRIPTION_MAX_LENGTH) {
      throw new InvalidValueError(
        `A descrição deve ter no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`,
      );
    }
    return normalized;
  }
}