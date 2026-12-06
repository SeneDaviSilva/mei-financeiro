const MAX_REAIS_DIGITS = 13;
const FIRST_CHECK_DIGIT_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const SECOND_CHECK_DIGIT_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const ALL_SAME_DIGITS = /^(\d)\1{13}$/;

/**
 * Restringe a digitação de valores em reais apenas para dígitos numéricos e
 * no máximo uma vírgula decimal com até duas casas (ex.: "81000,00").
 */
export function sanitizeMoneyInput(raw: string): string {
  const onlyValidChars = raw.replace(/[^\d.,]/g, "");
  if (onlyValidChars === "") {
    return "";
  }

  let normalized = onlyValidChars;
  if (!normalized.includes(",")) {
    const singleDotDecimal = /^(\d*)\.(\d{0,2})$/.exec(normalized);
    if (singleDotDecimal) {
      normalized = `${singleDotDecimal[1]},${singleDotDecimal[2]}`;
    } else {
      normalized = normalized.replace(/\./g, "");
    }
  } else {
    normalized = normalized.replace(/\./g, "");
  }

  const commaIndex = normalized.indexOf(",");
  if (commaIndex === -1) {
    return normalized.slice(0, MAX_REAIS_DIGITS);
  }

  const rawInteger = normalized.slice(0, commaIndex).slice(0, MAX_REAIS_DIGITS);
  const integerPart = rawInteger === "" ? "0" : rawInteger;
  const decimalPart = normalized
    .slice(commaIndex + 1)
    .replace(/,/g, "")
    .slice(0, 2);

  return `${integerPart},${decimalPart}`;
}

/**
 * Mantém apenas dígitos numéricos (máximo de 14) e aplica automaticamente a
 * máscara padrão de CNPJ: 00.000.000/0001-00.
 */
export function formatNumericCnpjMask(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 14);

  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 5) {
    return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  }
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }

  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function calculateNumericCheckDigit(
  digits: string,
  weights: readonly number[],
): number {
  const sum = weights.reduce(
    (total, weight, index) => total + Number(digits[index]) * weight,
    0,
  );
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

/**
 * Quando o usuário digita 14 dígitos numéricos cujos dígitos verificadores não
 * conferem com o módulo 11 da Receita Federal, devolve a versão mascarada com
 * os dígitos verificadores válidos para facilitar o ajuste no formulário.
 * Retorna `null` quando o CNPJ ainda está incompleto ou já é válido.
 */
export function getCnpjCheckDigitSuggestion(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 14) {
    return null;
  }

  const base = digits.slice(0, 12);
  const d1 = calculateNumericCheckDigit(base, FIRST_CHECK_DIGIT_WEIGHTS);
  const d2 = calculateNumericCheckDigit(
    `${base}${d1}`,
    SECOND_CHECK_DIGIT_WEIGHTS,
  );
  const candidate = `${base}${d1}${d2}`;

  if (candidate === digits && !ALL_SAME_DIGITS.test(digits)) {
    return null;
  }

  if (ALL_SAME_DIGITS.test(candidate)) {
    return "00.000.000/0001-91";
  }

  return formatNumericCnpjMask(candidate);
}
