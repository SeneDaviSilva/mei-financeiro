import { describe, expect, it } from "vitest";
import { Cnpj } from "../../../../domain/identity/value-objects/cnpj.vo";
import { InvalidValueError } from "../../../../domain/shared/errors/domain.error";
import { toCompanyProfile, toProfileWriteRow, type ProfileRow } from "./profile.mapper";

const row: ProfileRow = {
  business_name: "Padaria Exemplo",
  cnpj: "11222333000181",
  annual_ceiling_cents: 8_100_000,
  monthly_das_amount_cents: 7_000,
};

describe("toCompanyProfile", () => {
  it("converte a linha em entidade", () => {
    const profile = toCompanyProfile(row);
    expect(profile.businessName).toBe("Padaria Exemplo");
    expect(profile.cnpj?.toMasked()).toBe("11.222.333/0001-81");
    expect(profile.annualCeiling.toCents()).toBe(8_100_000);
    expect(profile.monthlyDasAmount.toCents()).toBe(7_000);
  });

  it("converte um perfil sem CNPJ", () => {
    expect(toCompanyProfile({ ...row, cnpj: null }).cnpj).toBeNull();
  });

  it("converte um CNPJ alfanumérico", () => {
    const profile = toCompanyProfile({ ...row, cnpj: "12ABC34501DE35" });
    expect(profile.cnpj?.toMasked()).toBe("12.ABC.345/01DE-35");
  });

  it("aceita os valores como texto", () => {
    const profile = toCompanyProfile({
      ...row,
      annual_ceiling_cents: "8100000",
      monthly_das_amount_cents: "7000",
    });
    expect(profile.annualCeiling.toCents()).toBe(8_100_000);
    expect(profile.monthlyDasAmount.toCents()).toBe(7_000);
  });

  it.each([
    ["CNPJ com dígito verificador errado", { cnpj: "11222333000182" }],
    ["CNPJ vazio", { cnpj: "" }],
    ["nome em branco", { business_name: "   " }],
    ["teto zero", { annual_ceiling_cents: 0 }],
    ["valor do DAS zero", { monthly_das_amount_cents: 0 }],
  ] as [string, Partial<ProfileRow>][])("rejeita %s", (_name, override) => {
    expect(() => toCompanyProfile({ ...row, ...override })).toThrow(InvalidValueError);
  });
});

describe("toProfileWriteRow", () => {
  it("devolve todos os campos, com o CNPJ sem máscara e sem user_id", () => {
    expect(toProfileWriteRow(toCompanyProfile(row))).toEqual(row);
  });

  it("grava o CNPJ digitado com máscara e em minúsculas como 14 caracteres maiúsculos", () => {
    const profile = toCompanyProfile(row);
    profile.changeCnpj(Cnpj.of("12.abc.345/01de-35"));
    expect(toProfileWriteRow(profile).cnpj).toBe("12ABC34501DE35");
  });

  it("grava null quando não há CNPJ", () => {
    expect(toProfileWriteRow(toCompanyProfile({ ...row, cnpj: null })).cnpj).toBeNull();
  });
});