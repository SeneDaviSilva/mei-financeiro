import {
  BusinessRuleViolationError,
  InvalidValueError,
} from "../../shared/errors/domain.error";
import { CalendarDate } from "../../shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../shared/value-objects/competence-period.vo";
import { Money } from "../../shared/value-objects/money.vo";

/** Situação da guia em uma data de referência. */
export type DasStatus = "PAID" | "PENDING" | "OVERDUE";

/** O DAS vence no dia 20 do mês seguinte à competência. */
const DUE_DAY = 20;

export interface CreateDasGuideProps {
  readonly competence: CompetencePeriod;
  readonly amount: Money;
}

export interface RestoreDasGuideProps {
  readonly id: string;
  readonly competence: CompetencePeriod;
  readonly amount: Money;
  readonly dueDate: CalendarDate;
  readonly paidOn: CalendarDate | null;
}

/** Guia mensal do DAS-MEI. */
export class DasGuide {
  private readonly _id: string;
  private readonly _competence: CompetencePeriod;
  private readonly _dueDate: CalendarDate;
  private _amount: Money;
  private _paidOn: CalendarDate | null;

  private constructor(props: RestoreDasGuideProps) {
    if (!props.id.trim()) {
      throw new InvalidValueError("Identificador da guia DAS inválido.");
    }
    DasGuide.assertPositiveAmount(props.amount);

    this._id = props.id;
    this._competence = props.competence;
    this._dueDate = props.dueDate;
    this._amount = props.amount;
    this._paidOn = props.paidOn;
  }

  /** Cria uma guia pendente, com id gerado e o vencimento padrão. */
  static create(props: CreateDasGuideProps): DasGuide {
    return new DasGuide({
      id: crypto.randomUUID(),
      competence: props.competence,
      amount: props.amount,
      dueDate: DasGuide.defaultDueDate(props.competence),
      paidOn: null,
    });
  }

  /** Reconstrói uma guia já persistida. Os invariantes são revalidados. */
  static restore(props: RestoreDasGuideProps): DasGuide {
    return new DasGuide(props);
  }

  /** Dia 20 do mês seguinte à competência. */
  static defaultDueDate(competence: CompetencePeriod): CalendarDate {
    const next = competence.next();
    return CalendarDate.of(next.year, next.month, DUE_DAY);
  }

  get id(): string {
    return this._id;
  }

  get competence(): CompetencePeriod {
    return this._competence;
  }

  get amount(): Money {
    return this._amount;
  }

  get dueDate(): CalendarDate {
    return this._dueDate;
  }

  /** Data do pagamento, ou `null` se a guia não foi paga. */
  get paidOn(): CalendarDate | null {
    return this._paidOn;
  }

  isPaid(): boolean {
    return this._paidOn !== null;
  }

  /** Vencida: não paga e com o vencimento anterior à data de referência. */
  isOverdueOn(today: CalendarDate): boolean {
    return !this.isPaid() && this._dueDate.compareTo(today) < 0;
  }

  statusOn(today: CalendarDate): DasStatus {
    if (this.isPaid()) return "PAID";
    return this.isOverdueOn(today) ? "OVERDUE" : "PENDING";
  }

  markAsPaid(paidOn: CalendarDate): void {
    if (this.isPaid()) {
      throw new BusinessRuleViolationError("Esta guia já está marcada como paga.");
    }
    this._paidOn = paidOn;
  }

  markAsUnpaid(): void {
    if (!this.isPaid()) {
      throw new BusinessRuleViolationError("Esta guia não está marcada como paga.");
    }
    this._paidOn = null;
  }

  /** Só é possível alterar o valor de uma guia que não foi paga. */
  updateAmount(amount: Money): void {
    if (this.isPaid()) {
      throw new BusinessRuleViolationError(
        "Desfaça o pagamento antes de alterar o valor da guia.",
      );
    }
    DasGuide.assertPositiveAmount(amount);
    this._amount = amount;
  }

  equals(other: DasGuide): boolean {
    return this._id === other._id;
  }

  private static assertPositiveAmount(amount: Money): void {
    if (!amount.isPositive()) {
      throw new InvalidValueError("O valor da guia DAS deve ser maior que zero.");
    }
  }
}