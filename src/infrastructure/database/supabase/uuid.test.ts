import { describe, expect, it } from "vitest";
import { isUuid } from "./uuid";

describe("isUuid", () => {
  it("aceita um UUID gerado pela plataforma", () => {
    expect(isUuid(crypto.randomUUID())).toBe(true);
  });

  it("aceita letras maiúsculas", () => {
    expect(isUuid("AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA")).toBe(true);
  });

  it.each([
    "",
    "abc",
    "123",
    "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    "aaaaaaaaaaaa4aaa8aaaaaaaaaaaaaaa",
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa-extra",
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\n",
    " aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    "' or 1=1 --",
  ])("rejeita %j", (value) => {
    expect(isUuid(value)).toBe(false);
  });
});