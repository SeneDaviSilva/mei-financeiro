import { describe, expect, it } from "vitest";
import type { CompanyProfile } from "../../domain/identity/entities/company-profile.entity";
import type { ProfileRepository } from "../../domain/identity/repositories/profile.repository";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { makeProfile } from "../testing/fixtures";
import { InMemoryProfileRepository } from "../testing/in-memory-profile.repository";
import {
  UpdateCompanyProfileUseCase,
  type UpdateCompanyProfileInput,
} from "./update-company-profile.use-case";

function setup(existing: CompanyProfile | null = null) {
  const profiles = new InMemoryProfileRepository(existing);
  const useCase = new UpdateCompanyProfileUseCase(profiles);
  return { profiles, useCase };
}

const validInput: UpdateCompanyProfileInput = {
  businessName: "  Padaria Exemplo  ",
  cnpj: "11.222.333/0001-81",
  annualCeilingCents: 8_100_000,
  monthlyDasAmountCents: 7_000,
};

describe("UpdateCompanyProfileUseCase", () => {
  describe("quando o usuário ainda não tem perfil", () => {
    it("cria o perfil, salva e devolve o DTO", async () => {
      const { profiles, useCase } = setup();

      const dto = await useCase.execute(validInput);

      expect(dto).toEqual({
        businessName: "Padaria Exemplo",
        cnpj: "11.222.333/0001-81",
        annualCeilingCents: 8_100_000,
        monthlyDasAmountCents: 7_000,
      });
      const stored = await profiles.find();
      expect(stored?.businessName).toBe("Padaria Exemplo");
      expect(stored?.cnpj?.toRaw()).toBe("11222333000181");
      expect(stored?.annualCeiling.toCents()).toBe(8_100_000);
      expect(stored?.monthlyDasAmount.toCents()).toBe(7_000);
    });

    it("aceita o CNPJ sem máscara e devolve com máscara", async () => {
      const { useCase } = setup();

      const dto = await useCase.execute({ ...validInput, cnpj: "11222333000181" });

      expect(dto.cnpj).toBe("11.222.333/0001-81");
    });

    it("aceita CNPJ alfanumérico em minúsculas e devolve em maiúsculas", async () => {
      const { useCase } = setup();

      const dto = await useCase.execute({ ...validInput, cnpj: "12.abc.345/01de-35" });

      expect(dto.cnpj).toBe("12.ABC.345/01DE-35");
    });

    it("aceita um perfil sem CNPJ", async () => {
      const { profiles, useCase } = setup();

      const dto = await useCase.execute({ ...validInput, cnpj: null });

      expect(dto.cnpj).toBeNull();
      expect((await profiles.find())?.cnpj).toBeNull();
    });

    it("aceita um teto personalizado", async () => {
      const { profiles, useCase } = setup();

      const dto = await useCase.execute({ ...validInput, annualCeilingCents: 10_000_000 });

      expect(dto.annualCeilingCents).toBe(10_000_000);
      expect((await profiles.find())?.annualCeiling.toCents()).toBe(10_000_000);
    });
  });

  describe("quando o usuário já tem perfil", () => {
    const newValues: UpdateCompanyProfileInput = {
      businessName: "Confeitaria Nova",
      cnpj: "00.000.000/0001-91",
      annualCeilingCents: 9_000_000,
      monthlyDasAmountCents: 8_000,
    };

    it("substitui todos os campos e devolve o DTO", async () => {
      const { profiles, useCase } = setup(makeProfile());

      const dto = await useCase.execute(newValues);

      expect(dto).toEqual({
        businessName: "Confeitaria Nova",
        cnpj: "00.000.000/0001-91",
        annualCeilingCents: 9_000_000,
        monthlyDasAmountCents: 8_000,
      });
      const stored = await profiles.find();
      expect(stored?.businessName).toBe("Confeitaria Nova");
      expect(stored?.cnpj?.toRaw()).toBe("00000000000191");
      expect(stored?.annualCeiling.toCents()).toBe(9_000_000);
      expect(stored?.monthlyDasAmount.toCents()).toBe(8_000);
    });

    it("remove o CNPJ quando a entrada traz null", async () => {
      const { profiles, useCase } = setup(makeProfile());

      await useCase.execute({ ...newValues, cnpj: null });

      expect((await profiles.find())?.cnpj).toBeNull();
    });

    it("salvar de novo os mesmos dados não muda o resultado", async () => {
      const { useCase } = setup(makeProfile());

      const first = await useCase.execute(newValues);
      const second = await useCase.execute(newValues);

      expect(second).toEqual(first);
    });
  });

  describe("entradas inválidas", () => {
    const invalidInputs: [string, Partial<UpdateCompanyProfileInput>][] = [
      ["CNPJ com dígito verificador errado", { cnpj: "11.222.333/0001-82" }],
      ["CNPJ em branco", { cnpj: "" }],
      ["nome em branco", { businessName: "   " }],
      ["nome com 121 caracteres", { businessName: "a".repeat(121) }],
      ["teto zero", { annualCeilingCents: 0 }],
      ["teto negativo", { annualCeilingCents: -1 }],
      ["teto fracionado", { annualCeilingCents: 1.5 }],
      ["valor do DAS zero", { monthlyDasAmountCents: 0 }],
      ["valor do DAS fracionado", { monthlyDasAmountCents: 70.5 }],
    ];

    it.each(invalidInputs)("rejeita %s e não cria o perfil", async (_name, override) => {
      const { profiles, useCase } = setup();

      await expect(useCase.execute({ ...validInput, ...override })).rejects.toThrow(
        InvalidValueError,
      );

      expect(await profiles.find()).toBeNull();
    });

    it.each(invalidInputs)("rejeita %s e não altera o perfil existente", async (_name, override) => {
      const { profiles, useCase } = setup(makeProfile());

      await expect(useCase.execute({ ...validInput, ...override })).rejects.toThrow(
        InvalidValueError,
      );

      const stored = await profiles.find();
      expect(stored?.businessName).toBe("Padaria Exemplo");
      expect(stored?.cnpj?.toMasked()).toBe("11.222.333/0001-81");
      expect(stored?.annualCeiling.toCents()).toBe(8_100_000);
      expect(stored?.monthlyDasAmount.toCents()).toBe(7_000);
    });

    it("valida o formato do CNPJ e dos valores antes de consultar o banco", async () => {
      const failingRepository: ProfileRepository = {
        find: async () => {
          throw new Error("o banco não deveria ser consultado");
        },
        save: async () => {
          throw new Error("o banco não deveria ser consultado");
        },
      };
      const useCase = new UpdateCompanyProfileUseCase(failingRepository);

      await expect(useCase.execute({ ...validInput, cnpj: "11.222.333/0001-82" })).rejects.toThrow(
        InvalidValueError,
      );
      await expect(useCase.execute({ ...validInput, annualCeilingCents: 1.5 })).rejects.toThrow(
        InvalidValueError,
      );
    });
  });
});