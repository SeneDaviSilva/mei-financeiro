import { z } from "zod";
import { Cnpj } from "../../domain/identity/value-objects/cnpj.vo";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { positiveMoneyCentsSchema } from "./money-input.schema";

const BUSINESS_NAME_MAX_LENGTH = 120;

const businessNameSchema = z
  .string({ error: "Informe o nome do negócio." })
  .trim()
  .min(1, { error: "Informe o nome do negócio." })
  .max(BUSINESS_NAME_MAX_LENGTH, {
    error: `O nome do negócio deve ter no máximo ${BUSINESS_NAME_MAX_LENGTH} caracteres.`,
  });

/**
 * Campo vazio (ou ausente) significa "sem CNPJ" e vira `null`. Se houver texto,
 * quem valida é o `Cnpj` do domínio (numérico ou alfanumérico, com ou sem
 * máscara). Sai normalizado: 14 caracteres, maiúsculos, sem máscara.
 */
const cnpjSchema = z
  .string({ error: "Informe o CNPJ em formato de texto." })
  .nullish()
  .transform((value, ctx): string | null => {
    const trimmed = value?.trim() ?? "";
    if (trimmed === "") {
      return null;
    }

    try {
      return Cnpj.of(trimmed).toRaw();
    } catch (error) {
      if (error instanceof InvalidValueError) {
        ctx.addIssue({ code: "custom", message: error.message });
        return z.NEVER;
      }
      throw error;
    }
  });

const annualCeilingSchema = positiveMoneyCentsSchema(
  "Informe o teto anual de faturamento.",
  "O teto anual deve ser maior que zero.",
);

const monthlyDasAmountSchema = positiveMoneyCentsSchema(
  "Informe o valor mensal do DAS.",
  "O valor mensal do DAS deve ser maior que zero.",
);

/** Formulário de configurações → `UpdateCompanyProfileInput`. */
export const profileSchema = z
  .object({
    businessName: businessNameSchema,
    cnpj: cnpjSchema,
    annualCeiling: annualCeilingSchema,
    monthlyDasAmount: monthlyDasAmountSchema,
  })
  .transform(({ annualCeiling, monthlyDasAmount, ...rest }) => ({
    ...rest,
    annualCeilingCents: annualCeiling,
    monthlyDasAmountCents: monthlyDasAmount,
  }));

export type ProfileFormInput = z.input<typeof profileSchema>;
export type ProfileParsed = z.output<typeof profileSchema>;