"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { DasGuideDto } from "../../application/tax-compliance/das.dto";
import { requireAuth } from "../../infrastructure/auth/require-auth";
import { makeUseCases } from "../../infrastructure/factories/make-use-cases";
import { type ActionResult, toActionError } from "../../presentation/lib/action-result";

const toggleDasPaymentPayloadSchema = z.object({
  id: z.guid({ error: "Guia do DAS inválida." }),
  paid: z.boolean({ error: "Estado de pagamento inválido." }),
});

export async function toggleDasPaymentAction(
  input: unknown,
): Promise<ActionResult<DasGuideDto>> {
  await requireAuth();

  const parsed = toggleDasPaymentPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dados da guia inválidos.",
    };
  }

  try {
    const useCases = await makeUseCases();
    const updated = await useCases.toggleDasPayment.execute(parsed.data);

    revalidatePath("/das");
    revalidatePath("/", "layout");

    return { ok: true, data: updated };
  } catch (error) {
    return toActionError(error);
  }
}
