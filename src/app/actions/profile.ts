"use server";

import { revalidatePath } from "next/cache";
import type { CompanyProfileDto } from "../../application/identity/identity.dto";
import { requireAuth } from "../../infrastructure/auth/require-auth";
import { makeUseCases } from "../../infrastructure/factories/make-use-cases";
import { type ActionResult, toActionError } from "../../presentation/lib/action-result";
import { profileSchema } from "../../presentation/schemas/profile.schema";

export async function updateCompanyProfileAction(
  input: unknown,
): Promise<ActionResult<CompanyProfileDto>> {
  await requireAuth();

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dados do perfil inválidos.",
    };
  }

  try {
    const useCases = await makeUseCases();
    const saved = await useCases.updateCompanyProfile.execute(parsed.data);

    revalidatePath("/das");
    revalidatePath("/dashboard");
    revalidatePath("/transactions");
    revalidatePath("/", "layout");

    return { ok: true, data: saved };
  } catch (error) {
    return toActionError(error);
  }
}
