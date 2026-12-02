import { InvalidValueError } from "../../shared/errors/domain.error";
import { Money } from "../../shared/value-objects/money.vo";

export type ThermometerStatus = "SAFE" | "WARNING" | "EXCEEDED";

/** Fração do teto a partir da qual o termômetro entra em "atenção" (80%). */
export const DEFAULT_WARNING_THRESHOLD = 0.8;

/** Excesso de até 20% sobre o teto mantém o MEI no regime até o fim do ano, com DAS complementar. */
export const EXCESS_TOLERANCE_RATE = 0.2;

export interface ThermometerReading {
  readonly status: ThermometerStatus;
  readonly accumulatedRevenue: Money;
  readonly ceiling: Money;
  /** Quanto ainda cabe no teto (zero se já foi excedido). */
  readonly remaining: Money;
  /** Quanto passou do teto (zero se não foi excedido). */
  readonly excess: Money;
  /** Receita acumulada dividida pelo teto, sem arredondar (0.83 = 83%; pode passar de 1). */
  readonly usageRatio: number;
  /** `true` se o excesso passou da tolerância de 20%, o que implica desenquadramento. */
  readonly exceedsTolerance: boolean;
}

/**
 * Cruza a receita acumulada do ano com o teto anual do MEI.
 * É um serviço de domínio puro: recebe valores, não consulta repositórios.
 */
export class MeiRevenueThermometerService {
  private readonly warningThreshold: number;

  constructor(warningThreshold: number = DEFAULT_WARNING_THRESHOLD) {
    if (!Number.isFinite(warningThreshold) || warningThreshold <= 0 || warningThreshold >= 1) {
      throw new InvalidValueError(
        "O limite de alerta deve ser uma fração maior que 0 e menor que 1.",
      );
    }
    this.warningThreshold = warningThreshold;
  }

  evaluate(accumulatedRevenue: Money, annualCeiling: Money): ThermometerReading {
    if (!annualCeiling.isPositive()) {
      throw new InvalidValueError("O teto anual deve ser maior que zero.");
    }
    if (accumulatedRevenue.isNegative()) {
      throw new InvalidValueError("A receita acumulada não pode ser negativa.");
    }

    const exceeded = accumulatedRevenue.isGreaterThan(annualCeiling);
    const toleranceLimit = annualCeiling.add(annualCeiling.multiply(EXCESS_TOLERANCE_RATE));

    return {
      status: this.classify(accumulatedRevenue, annualCeiling),
      accumulatedRevenue,
      ceiling: annualCeiling,
      remaining: exceeded ? Money.zero() : annualCeiling.subtract(accumulatedRevenue),
      excess: exceeded ? accumulatedRevenue.subtract(annualCeiling) : Money.zero(),
      usageRatio: accumulatedRevenue.toCents() / annualCeiling.toCents(),
      exceedsTolerance: accumulatedRevenue.isGreaterThan(toleranceLimit),
    };
  }

  private classify(accumulated: Money, ceiling: Money): ThermometerStatus {
    if (accumulated.isGreaterThan(ceiling)) return "EXCEEDED";
    if (accumulated.isGreaterThanOrEqualTo(ceiling.multiply(this.warningThreshold))) {
      return "WARNING";
    }
    return "SAFE";
  }
}