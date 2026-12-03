import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../shared/errors/domain.error";
import { Cnpj } from "./cnpj.vo";

describe("Cnpj", () => {
  describe("of (válidos)", () => {
    it.each([
      "11.222.333/0001-81",
      "11222333000181",
      "00.000.000/0001-91",
      // Exemplo da Receita Federal para o formato alfanumérico.
      "12.ABC.345/01DE-35",
      "12.abc.345/01de-35",
      // Primeiro CNPJ alfanumérico emitido (uma filial do Banco do Brasil).
      "00.000.000/E08G-12",
    ])("aceita %s", (value) => {
      expect(() => Cnpj.of(value)).not.toThrow();
    });
  });

  describe("of (inválidos)", () => {
    it.each([
      "11.222.333/0001-82", // segundo dígito verificador errado
      "11.222.333/0001-80", // segundo dígito verificador errado
      "12.ABC.345/01DE-36", // alfanumérico com dígito errado
      "11111111111111", // todos os caracteres iguais
      "00000000000000",
      "1122233300018", // 13 caracteres
      "112223330001811", // 15 caracteres
      "11222333000AB1", // letras nas posições dos dígitos verificadores
      "11.222.333/0001-8!", // caractere inválido
      "",
    ])("rejeita %j", (value) => {
      expect(() => Cnpj.of(value)).toThrow(InvalidValueError);
    });
  });

  describe("formatação", () => {
    it("toMasked aplica a máscara no formato numérico", () => {
      expect(Cnpj.of("11222333000181").toMasked()).toBe("11.222.333/0001-81");
    });

    it("toMasked aplica a máscara no formato alfanumérico", () => {
      expect(Cnpj.of("12ABC34501DE35").toMasked()).toBe("12.ABC.345/01DE-35");
    });

    it("toRaw devolve os 14 caracteres normalizados, em maiúsculas", () => {
      expect(Cnpj.of("12.abc.345/01de-35").toRaw()).toBe("12ABC34501DE35");
      expect(Cnpj.of("11.222.333/0001-81").toRaw()).toBe("11222333000181");
    });

    it("toString é igual a toMasked", () => {
      const cnpj = Cnpj.of("11222333000181");
      expect(cnpj.toString()).toBe(cnpj.toMasked());
    });
  });

  describe("equals", () => {
    it("ignora a máscara e a caixa das letras", () => {
      expect(Cnpj.of("11.222.333/0001-81").equals(Cnpj.of("11222333000181"))).toBe(true);
      expect(Cnpj.of("12.abc.345/01de-35").equals(Cnpj.of("12ABC34501DE35"))).toBe(true);
    });

    it("diferencia CNPJs distintos", () => {
      expect(Cnpj.of("11222333000181").equals(Cnpj.of("00000000000191"))).toBe(false);
    });
  });

  it("é imutável", () => {
    expect(Object.isFrozen(Cnpj.of("11222333000181"))).toBe(true);
  });
});