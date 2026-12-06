import { z } from "zod";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { positiveMoneyCentsSchema } from "./money-input.schema";

const DESCRIPTION_MAX_LENGTH = 200;
const INVALID_DATE_MESSAGE = "Data inválida: informe uma data real no formato AAAA-MM-DD.";

const typeSchema = z.enum(["INCOME", "EXPENSE"], {
  error: "Escolha se o lançamento é uma entrada ou uma saída.",
});

const amountSchema = positiveMoneyCentsSchema(
  "Informe o valor do lançamento.",
  "O valor do lançamento deve ser maior que zero.",
);

/** Valida com o mesmo `CalendarDate` do domínio e devolve "AAAA-MM-DD". */
const dateSchema = z.string({ error: "Informe a data do lançamento." }).transform((value, ctx) => {
  try {
    return CalendarDate.fromISO(value.trim()).toISO();
  } catch (error) {
    if (error instanceof InvalidValueError) {
      ctx.addIssue({ code: "custom", message: INVALID_DATE_MESSAGE });
      return z.NEVER;
    }
    throw error;
  }
});

const descriptionSchema = z
  .string({ error: "Informe a descrição do lançamento." })
  .trim()
  .min(1, { error: "Informe a descrição do lançamento." })
  .max(DESCRIPTION_MAX_LENGTH, {
    error: `A descrição deve ter no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`,
  });

/**
 * `z.guid()` aceita qualquer UUID no formato 8-4-4-4-12, igual ao `isUuid` da
 * infraestrutura. `z.uuid()` seria mais estrito (exige versão e variante).
 */
const categoryIdSchema = z.guid({ error: "Escolha uma categoria." });
const transactionIdSchema = z.guid({ error: "Lançamento inválido." });

/** Formulário de novo lançamento → `CreateTransactionInput`. */
export const createTransactionSchema = z
  .object({
    type: typeSchema,
    amount: amountSchema,
    date: dateSchema,
    description: descriptionSchema,
    categoryId: categoryIdSchema,
  })
  .transform(({ amount, ...rest }) => ({ ...rest, amountCents: amount }));

/** Formulário de edição → `UpdateTransactionInput`. O tipo não muda. */
export const updateTransactionSchema = z
  .object({
    id: transactionIdSchema,
    amount: amountSchema,
    date: dateSchema,
    description: descriptionSchema,
    categoryId: categoryIdSchema,
  })
  .transform(({ amount, ...rest }) => ({ ...rest, amountCents: amount }));

export type CreateTransactionFormInput = z.input<typeof createTransactionSchema>;
export type CreateTransactionParsed = z.output<typeof createTransactionSchema>;
export type UpdateTransactionFormInput = z.input<typeof updateTransactionSchema>;
export type UpdateTransactionParsed = z.output<typeof updateTransactionSchema>;