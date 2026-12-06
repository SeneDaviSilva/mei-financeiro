import { describe, expect, it } from "vitest";
import { Cnpj } from "../../domain/identity/value-objects/cnpj.vo";
import {
  formatNumericCnpjMask,
  getCnpjCheckDigitSuggestion,
  sanitizeMoneyInput,
} from "./input-masks";

describe("input-masks", () => {
  describe("sanitizeMoneyInput", () => {
    it("remove letras, espaços e símbolos mantendo apenas números e vírgula decimal", () => {
      expect(sanitizeMoneyInput("abc123def")).toBe("123");
      expect(sanitizeMoneyInput("R$ 75,90abc")).toBe("75,90");
      expect(sanitizeMoneyInput("-81000,00")).toBe("81000,00");
    });

    it("limita centavos a 2 casas, parte inteira a 13 dígitos e aceita ponto decimal único", () => {
      expect(sanitizeMoneyInput("75.90")).toBe("75,90");
      expect(sanitizeMoneyInput("81.000")).toBe("81000");
      expect(sanitizeMoneyInput("12,3456")).toBe("12,34");
      expect(sanitizeMoneyInput("12,3,4")).toBe("12,34");
      expect(sanitizeMoneyInput("123456789012345")).toBe("1234567890123");
    });
  });

  describe("formatNumericCnpjMask", () => {
    it("bloqueia letras, limita a 14 dígitos e formata progressivamente no padrão 00.000.000/0001-00", () => {
      expect(formatNumericCnpjMask("ab11cd")).toBe("11");
      expect(formatNumericCnpjMask("11222")).toBe("11.222");
      expect(formatNumericCnpjMask("11222333")).toBe("11.222.333");
      expect(formatNumericCnpjMask("112223330001")).toBe("11.222.333/0001");
      expect(formatNumericCnpjMask("11222333000181999")).toBe(
        "11.222.333/0001-81",
      );
    });
  });

  describe("getCnpjCheckDigitSuggestion", () => {
    it("retorna null enquanto incompleto ou quando o CNPJ já é válido", () => {
      expect(getCnpjCheckDigitSuggestion("11.222.333/0001-8")).toBeNull();
      expect(getCnpjCheckDigitSuggestion("11.222.333/0001-81")).toBeNull();
      expect(getCnpjCheckDigitSuggestion("00.000.000/0001-91")).toBeNull();
    });

    it("sugere dígitos verificadores válidos no padrão Receita Federal quando divergem", () => {
      const fromZeros = getCnpjCheckDigitSuggestion("00.000.000/0001-00");
      expect(fromZeros).toBe("00.000.000/0001-91");
      expect(() => Cnpj.of(fromZeros!)).not.toThrow();

      const fromSeq = getCnpjCheckDigitSuggestion("12.345.678/0001-00");
      expect(fromSeq).toBe("12.345.678/0001-95");
      expect(() => Cnpj.of(fromSeq!)).not.toThrow();
    });
  });
});
