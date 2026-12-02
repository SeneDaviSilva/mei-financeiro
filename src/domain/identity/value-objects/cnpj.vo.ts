import { InvalidValueError } from "../../shared/errors/domain.error";

/** Pesos do módulo 11 definidos pela Receita Federal. */
const FIRST_CHECK_DIGIT_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const SECOND_CHECK_DIGIT_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;

const MASK_CHARACTERS = /[.\-/\s]/g;
/** 12 caracteres (números ou letras maiúsculas) + 2 dígitos verificadores numéricos. */
const CNPJ_PATTERN = /^[0-9A-Z]{12}[0-9]{2}$/;
const ALL_SAME_CHARACTER = /^(.)\1{13}$/;

/** Calcula um dígito verificador. Cada caractere vale seu código ASCII menos 48. */
function calculateCheckDigit(chars: string, weights: readonly number[]): number {
  const sum = weights.reduce(
    (total, weight, index) => total + (chars.charCodeAt(index) - 48) * weight,
    0,
  );
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

/**
 * CNPJ imutável. Aceita o formato numérico e o alfanumérico (a partir de julho
 * de 2026), com ou sem máscara, e guarda apenas os 14 caracteres normalizados.
 */
export class Cnpj {
  private readonly raw: string;

  private constructor(raw: string) {
    this.raw = raw;
    Object.freeze(this);
  }

  /** Aceita, por exemplo, "11.222.333/0001-81", "11222333000181" ou "12.abc.345/01de-35". */
  static of(value: string): Cnpj {
    const raw = value.replace(MASK_CHARACTERS, "").toUpperCase();

    if (!CNPJ_PATTERN.test(raw)) {
      throw new InvalidValueError(
        "CNPJ inválido: informe 14 caracteres (12 números ou letras e 2 dígitos verificadores).",
      );
    }
    if (ALL_SAME_CHARACTER.test(raw)) {
      throw new InvalidValueError("CNPJ inválido.");
    }

    const base = raw.slice(0, 12);
    const firstDigit = calculateCheckDigit(base, FIRST_CHECK_DIGIT_WEIGHTS);
    const secondDigit = calculateCheckDigit(`${base}${firstDigit}`, SECOND_CHECK_DIGIT_WEIGHTS);

    if (raw.slice(12) !== `${firstDigit}${secondDigit}`) {
      throw new InvalidValueError("CNPJ inválido: os dígitos verificadores não conferem.");
    }

    return new Cnpj(raw);
  }

  /** Os 14 caracteres, sem máscara. Ex.: "11222333000181". */
  toRaw(): string {
    return this.raw;
  }

  /** Ex.: "11.222.333/0001-81". */
  toMasked(): string {
    const r = this.raw;
    return `${r.slice(0, 2)}.${r.slice(2, 5)}.${r.slice(5, 8)}/${r.slice(8, 12)}-${r.slice(12)}`;
  }

  equals(other: Cnpj): boolean {
    return this.raw === other.raw;
  }

  toString(): string {
    return this.toMasked();
  }
}