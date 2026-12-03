import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../shared/errors/domain.error";
import { Money } from "../../shared/value-objects/money.vo";
import { Cnpj } from "../value-objects/cnpj.vo";
import { CompanyProfile, DEFAULT_ANNUAL_CEILING } from "./company-profile.entity";

const dasAmount = Money.fromCents(7_000);

function buildProfile(): CompanyProfile {
  return CompanyProfile.create({ businessName: "Padaria Exemplo", monthlyDasAmount: dasAmount });
}

describe("CompanyProfile", () => {
  it("o teto padrão é R$ 81.000,00", () => {
    expect(DEFAULT_ANNUAL_CEILING.toCents()).toBe(8_100_000);
  });

  describe("create", () => {
    it("usa o teto padrão e fica sem CNPJ quando eles não são informados", () => {
      const profile = buildProfile();
      expect(profile.businessName).toBe("Padaria Exemplo");
      expect(profile.cnpj).toBeNull();
      expect(profile.annualCeiling.equals(DEFAULT_ANNUAL_CEILING)).toBe(true);
      expect(profile.monthlyDasAmount.equals(dasAmount)).toBe(true);
    });

    it("aceita CNPJ e teto personalizados", () => {
      const profile = CompanyProfile.create({
        businessName: "Padaria Exemplo",
        monthlyDasAmount: dasAmount,
        cnpj: Cnpj.of("11.222.333/0001-81"),
        annualCeiling: Money.fromCents(10_000_000),
      });
      expect(profile.cnpj?.toMasked()).toBe("11.222.333/0001-81");
      expect(profile.annualCeiling.toCents()).toBe(10_000_000);
    });

    it("remove espaços nas pontas do nome", () => {
      const profile = CompanyProfile.create({
        businessName: "  Padaria Exemplo  ",
        monthlyDasAmount: dasAmount,
      });
      expect(profile.businessName).toBe("Padaria Exemplo");
    });
  });

  describe("validações", () => {
    it.each(["", "   "])("rejeita o nome em branco %j", (businessName) => {
      expect(() => CompanyProfile.create({ businessName, monthlyDasAmount: dasAmount })).toThrow(
        InvalidValueError,
      );
    });

    it("aceita nome com 120 caracteres e rejeita com 121", () => {
      expect(() =>
        CompanyProfile.create({ businessName: "a".repeat(120), monthlyDasAmount: dasAmount }),
      ).not.toThrow();
      expect(() =>
        CompanyProfile.create({ businessName: "a".repeat(121), monthlyDasAmount: dasAmount }),
      ).toThrow(InvalidValueError);
    });

    it("rejeita teto anual zero ou negativo", () => {
      for (const annualCeiling of [Money.zero(), Money.fromCents(-1)]) {
        expect(() =>
          CompanyProfile.create({
            businessName: "Padaria Exemplo",
            monthlyDasAmount: dasAmount,
            annualCeiling,
          }),
        ).toThrow(InvalidValueError);
      }
    });

    it("rejeita valor do DAS zero ou negativo", () => {
      for (const monthlyDasAmount of [Money.zero(), Money.fromCents(-1)]) {
        expect(() =>
          CompanyProfile.create({ businessName: "Padaria Exemplo", monthlyDasAmount }),
        ).toThrow(InvalidValueError);
      }
    });
  });

  describe("alterações", () => {
    it("rename troca o nome", () => {
      const profile = buildProfile();
      profile.rename("  Confeitaria Exemplo  ");
      expect(profile.businessName).toBe("Confeitaria Exemplo");
    });

    it("rename rejeita nome em branco e mantém o anterior", () => {
      const profile = buildProfile();
      expect(() => profile.rename("   ")).toThrow(InvalidValueError);
      expect(profile.businessName).toBe("Padaria Exemplo");
    });

    it("changeCnpj define e remove o CNPJ", () => {
      const profile = buildProfile();
      profile.changeCnpj(Cnpj.of("11222333000181"));
      expect(profile.cnpj?.toMasked()).toBe("11.222.333/0001-81");
      profile.changeCnpj(null);
      expect(profile.cnpj).toBeNull();
    });

    it("changeAnnualCeiling troca o teto e rejeita zero mantendo o anterior", () => {
      const profile = buildProfile();
      profile.changeAnnualCeiling(Money.fromCents(11_000_000));
      expect(profile.annualCeiling.toCents()).toBe(11_000_000);
      expect(() => profile.changeAnnualCeiling(Money.zero())).toThrow(InvalidValueError);
      expect(profile.annualCeiling.toCents()).toBe(11_000_000);
    });

    it("changeMonthlyDasAmount troca o valor e rejeita zero mantendo o anterior", () => {
      const profile = buildProfile();
      profile.changeMonthlyDasAmount(Money.fromCents(8_000));
      expect(profile.monthlyDasAmount.toCents()).toBe(8_000);
      expect(() => profile.changeMonthlyDasAmount(Money.zero())).toThrow(InvalidValueError);
      expect(profile.monthlyDasAmount.toCents()).toBe(8_000);
    });
  });

  describe("restore", () => {
    it("reconstrói o perfil com os valores persistidos", () => {
      const profile = CompanyProfile.restore({
        businessName: "Padaria Exemplo",
        cnpj: Cnpj.of("11222333000181"),
        annualCeiling: Money.fromCents(9_000_000),
        monthlyDasAmount: dasAmount,
      });
      expect(profile.cnpj?.toRaw()).toBe("11222333000181");
      expect(profile.annualCeiling.toCents()).toBe(9_000_000);
    });

    it("revalida os invariantes de dados persistidos", () => {
      expect(() =>
        CompanyProfile.restore({
          businessName: "Padaria Exemplo",
          cnpj: null,
          annualCeiling: Money.zero(),
          monthlyDasAmount: dasAmount,
        }),
      ).toThrow(InvalidValueError);
    });
  });
});