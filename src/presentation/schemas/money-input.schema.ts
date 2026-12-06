import { z } from "zod";

/**
 * Máximo de dígitos da parte em reais. Com 13 dígitos e 2 casas decimais o valor
 * em centavos fica abaixo de 10^15, dentro do inteiro seguro do JavaScript.
 */
const MAX_REAIS_DIGITS = 13;

const CURRENCY_PREFIX = /^R\$\s*/;
/** "12,34", "1.234,56", "81.000,00": vírgula decimal e pontos de milhar opcionais. */
const WITH_COMMA = /^(\d+|\d{1,3}(?:\.\d{3})+),(\d{1,2})$/;
/** "81000", "81.000": sem centavos. Ponto seguido de exatamente 3 dígitos é milhar. */
const WHOLE_NUMBER = /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/;
/** "12.5", "12.34": ponto como separador decimal, com 1 ou 2 casas. */
const WITH_DOT_DECIMAL = /^(\d+)\.(\d{1,2})$/;

interface AmountParts {
  readonly reais: string;
  readonly cents: string;
}

function splitAmount(text: string): AmountParts | null {
  const withComma = WITH_COMMA.exec(text);
  if (withComma) {
    return { reais: withComma[1], cents: withComma[2] };
  }
  if (WHOLE_NUMBER.test(text)) {
    return { reais: text, cents: "" };
  }
  const withDot = WITH_DOT_DECIMAL.exec(text);
  if (withDot) {
    return { reais: withDot[1], cents: withDot[2] };
  }
  return null;
}

/**
 * Converte um valor digitado em reais ("12,34", "1.234,56", "R$ 75,90") para
 * centavos inteiros, sem passar por ponto flutuante. Devolve `null` se o texto
 * não for um valor monetário reconhecido. Não decide se o valor é positivo.
 */
export function parseBrlToCents(raw: string): number | null {
  const text = raw.trim().replace(CURRENCY_PREFIX, "").trim();

  const parts = splitAmount(text);
  if (!parts) {
    return null;
  }

  const reais = parts.reais.replace(/\./g, "").replace(/^0+(?=\d)/, "");
  if (reais.length > MAX_REAIS_DIGITS) {
    return null;
  }

  const cents = Number(reais) * 100 + Number(parts.cents.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Texto digitado em reais → centavos inteiros maiores que zero. */
export function positiveMoneyCentsSchema(requiredMessage: string, positiveMessage: string) {
  return z.string({ error: requiredMessage }).transform((value, ctx) => {
    const trimmed = value.trim();
    if (trimmed === "") {
      ctx.addIssue({ code: "custom", message: requiredMessage });
      return z.NEVER;
    }

    const cents = parseBrlToCents(trimmed);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Informe um valor válido em reais, como 150,00." });
      return z.NEVER;
    }
    if (cents <= 0) {
      ctx.addIssue({ code: "custom", message: positiveMessage });
      return z.NEVER;
    }

    return cents;
  });
}