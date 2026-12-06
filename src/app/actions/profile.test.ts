import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateCompanyProfileUseCase } from "../../application/identity/update-company-profile.use-case";
import { InMemoryProfileRepository } from "../../application/testing/in-memory-profile.repository";

const { requireAuthMock, revalidatePathMock, makeUseCasesMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  makeUseCasesMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("../../infrastructure/auth/require-auth", () => ({
  requireAuth: requireAuthMock,
}));

vi.mock("../../infrastructure/factories/make-use-cases", () => ({
  makeUseCases: makeUseCasesMock,
}));

import { updateCompanyProfileAction } from "./profile";

describe("profile Server Actions", () => {
  let profileRepo: InMemoryProfileRepository;

  beforeEach(() => {
    requireAuthMock.mockReset();
    requireAuthMock.mockResolvedValue("user-123");
    revalidatePathMock.mockClear();

    profileRepo = new InMemoryProfileRepository();
    makeUseCasesMock.mockReset();
    makeUseCasesMock.mockResolvedValue({
      updateCompanyProfile: new UpdateCompanyProfileUseCase(profileRepo),
    });
  });

  it("exige autenticação antes de atualizar o perfil", async () => {
    requireAuthMock.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(updateCompanyProfileAction({})).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
  });

  it("valida campos com profileSchema e persiste o perfil da empresa", async () => {
    const result = await updateCompanyProfileAction({
      businessName: "Studio Sene MEI",
      cnpj: "11.222.333/0001-81",
      annualCeiling: "81.000,00",
      monthlyDasAmount: "75,90",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data).toEqual({
      businessName: "Studio Sene MEI",
      cnpj: "11.222.333/0001-81",
      annualCeilingCents: 8_100_000,
      monthlyDasAmountCents: 7_590,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/das");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");
    expect(revalidatePathMock).toHaveBeenCalledWith("/transactions");
  });

  it("rejeita CNPJ inválido sem chamar caso de uso", async () => {
    const result = await updateCompanyProfileAction({
      businessName: "Studio Sene MEI",
      cnpj: "00.000.000/0001-00",
      annualCeiling: "81.000,00",
      monthlyDasAmount: "75,90",
    });

    expect(result.ok).toBe(false);
    expect(makeUseCasesMock).not.toHaveBeenCalled();
  });
});
