import { describe, expect, it } from "vitest";
import type { UpdateCompanyProfileInput } from "../../application/identity/update-company-profile.use-case";
import { profileSchema } from "./profile.schema";

const validInput = {
  businessName: "Padaria Exemplo",
  cnpj: "11.222.333/0001-81",
  annualCeiling: "81.000,00",
  monthlyDasAmount: "75,90",
};

interface ParseOutcome {
  readonly success: boolean;
  readonly error?: {
    readonly issues: readonly {
      readonly path: readonly PropertyKey[];
      readonly message: string;
    }[];
  };
}

function failedPaths(result: ParseOutcome): string[] {
  return result.error ? result.error.issues.map((issue) => issue.path.join(".")) : [];
}

describe("profileSchema", () => {
  it("converte o formulário em um UpdateCompanyProfileInput", () => {
    const result = profileSchema.safeParse(validInput);

    expect(result.success).toBe(true);
    if (result.success) {
      const input: UpdateCompanyProfileInput = result.data;
      expect(input).toEqual({
        businessName: "Padaria Exemplo",
        cnpj: "11222333000181",
        annualCeilingCents: 8_100_000,
        monthlyDasAmountCents: 7_590,
      });
    }
  });

  describe("cnpj", () => {
    const emptyCases: { label: string; cnpj: string | null | undefined }[] = [
      { label: "texto vazio", cnpj: "" },
      { label: "só espaços", cnpj: "   " },
      { label: "null", cnpj: null },
      { label: "undefined", cnpj: undefined },
    ];

    it.each(emptyCases)("converte $label em null", ({ cnpj }) => {
      const result = profileSchema.safeParse({ ...validInput, cnpj });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.cnpj).toBeNull();
      }
    });

    it("converte a chave ausente em null", () => {
      const result = profileSchema.safeParse({
        businessName: validInput.businessName,
        annualCeiling: validInput.annualCeiling,
        monthlyDasAmount: validInput.monthlyDasAmount,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.cnpj).toBeNull();
      }
    });

    const validCases: [string, string][] = [
      ["11.222.333/0001-81", "11222333000181"],
      ["11222333000181", "11222333000181"],
      ["12.ABC.345/01DE-35", "12ABC34501DE35"],
      ["12.abc.345/01de-35", "12ABC34501DE35"],
      ["00.000.000/E08G-12", "00000000E08G12"],
    ];

    it.each(validCases)("normaliza %j para %j", (cnpj, expected) => {
      const result = profileSchema.safeParse({ ...validInput, cnpj });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.cnpj).toBe(expected);
      }
    });

    it.each([
      "11.222.333/0001-82",
      "12.ABC.345/01DE-36",
      "00.000.000/0000-00",
      "11111111111111",
      "123",
      "11222333000AB1",
    ])("recusa o CNPJ inválido %j com a mensagem do domínio", (cnpj) => {
      const result = profileSchema.safeParse({ ...validInput, cnpj });

      expect(result.success).toBe(false);
      expect(failedPaths(result)).toContain("cnpj");
      if (!result.success) {
        expect(result.error.issues[0].message).toContain("CNPJ");
      }
    });
  });

  describe("businessName", () => {
    it("remove espaços das pontas e aceita 120 caracteres", () => {
      const trimmed = profileSchema.safeParse({ ...validInput, businessName: "  Padaria  " });
      expect(trimmed.success).toBe(true);
      if (trimmed.success) {
        expect(trimmed.data.businessName).toBe("Padaria");
      }

      const maxLength = profileSchema.safeParse({ ...validInput, businessName: "a".repeat(120) });
      expect(maxLength.success).toBe(true);
    });

    const invalidNames = [
      { label: "vazio", value: "" },
      { label: "só espaços", value: "   " },
      { label: "com 121 caracteres", value: "a".repeat(121) },
    ];

    it.each(invalidNames)("recusa o nome $label", ({ value }) => {
      const result = profileSchema.safeParse({ ...validInput, businessName: value });

      expect(result.success).toBe(false);
      expect(failedPaths(result)).toContain("businessName");
    });
  });

  describe("valores monetários", () => {
    it("converte teto anual e DAS mensal em centavos", () => {
      const result = profileSchema.safeParse({
        ...validInput,
        annualCeiling: "R$ 81.000,00",
        monthlyDasAmount: "70",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.annualCeilingCents).toBe(8_100_000);
        expect(result.data.monthlyDasAmountCents).toBe(7_000);
      }
    });

    const invalidValues = ["", "   ", "0", "0,00", "-75,90", "12,345", "12.34,56", "abc"];

    it.each(invalidValues)("recusa o teto anual %j", (annualCeiling) => {
      const result = profileSchema.safeParse({ ...validInput, annualCeiling });

      expect(result.success).toBe(false);
      expect(failedPaths(result)).toContain("annualCeiling");
    });

    it.each(invalidValues)("recusa o DAS mensal %j", (monthlyDasAmount) => {
      const result = profileSchema.safeParse({ ...validInput, monthlyDasAmount });

      expect(result.success).toBe(false);
      expect(failedPaths(result)).toContain("monthlyDasAmount");
    });
  });

  it("aponta todos os campos inválidos de uma vez", () => {
    const result = profileSchema.safeParse({
      businessName: "",
      cnpj: "123",
      annualCeiling: "0",
      monthlyDasAmount: "x",
    });

    expect(result.success).toBe(false);
    expect(failedPaths(result)).toEqual(
      expect.arrayContaining(["businessName", "cnpj", "annualCeiling", "monthlyDasAmount"]),
    );
  });
});