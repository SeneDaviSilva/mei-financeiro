"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { TransactionDto } from "../../application/financial/financial.dto";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { requireAuth } from "../../infrastructure/auth/require-auth";
import { makeUseCases } from "../../infrastructure/factories/make-use-cases";
import { type ActionResult, toActionError } from "../../presentation/lib/action-result";

const DESCRIPTION_MAX_LENGTH = 200;

const dateStringSchema = z
  .string({ error: "Informe a data do lançamento." })
  .transform((value, ctx) => {
    try {
      return CalendarDate.fromISO(value.trim()).toISO();
    } catch (error) {
      if (error instanceof InvalidValueError) {
        ctx.addIssue({
          code: "custom",
          message: "Data inválida: informe uma data real no formato AAAA-MM-DD.",
        });
        return z.NEVER;
      }
      throw error;
    }
  });

const amountCentsSchema = z
  .number({ error: "Informe o valor do lançamento." })
  .int({ error: "O valor do lançamento é inválido." })
  .positive({ error: "O valor do lançamento deve ser maior que zero." })
  .refine(Number.isSafeInteger, { error: "O valor informado é muito alto." });

const descriptionSchema = z
  .string({ error: "Informe a descrição do lançamento." })
  .trim()
  .min(1, { error: "Informe a descrição do lançamento." })
  .max(DESCRIPTION_MAX_LENGTH, {
    error: `A descrição deve ter no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`,
  });

const createTransactionPayloadSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"], {
    error: "Escolha se o lançamento é uma entrada ou uma saída.",
  }),
  amountCents: amountCentsSchema,
  date: dateStringSchema,
  description: descriptionSchema,
  categoryId: z.guid({ error: "Escolha uma categoria." }),
});

const updateTransactionPayloadSchema = z.object({
  id: z.guid({ error: "Lançamento inválido." }),
  amountCents: amountCentsSchema,
  date: dateStringSchema,
  description: descriptionSchema,
  categoryId: z.guid({ error: "Escolha uma categoria." }),
});

const deleteTransactionPayloadSchema = z.object({
  id: z.guid({ error: "Lançamento inválido." }),
});

export async function createTransactionAction(
  input: unknown,
): Promise<ActionResult<TransactionDto>> {
  await requireAuth();

  const parsed = createTransactionPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dados do lançamento inválidos.",
    };
  }

  try {
    const useCases = await makeUseCases();
    const created = await useCases.createTransaction.execute(parsed.data);

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");

    return { ok: true, data: created };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateTransactionAction(
  input: unknown,
): Promise<ActionResult<TransactionDto>> {
  await requireAuth();

  const parsed = updateTransactionPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dados do lançamento inválidos.",
    };
  }

  try {
    const useCases = await makeUseCases();
    const updated = await useCases.updateTransaction.execute(parsed.data);

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");

    return { ok: true, data: updated };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteTransactionAction(
  input: unknown,
): Promise<ActionResult<void>> {
  await requireAuth();

  const parsed = deleteTransactionPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Lançamento inválido.",
    };
  }

  try {
    const useCases = await makeUseCases();
    await useCases.deleteTransaction.execute({ id: parsed.data.id });

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");

    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
