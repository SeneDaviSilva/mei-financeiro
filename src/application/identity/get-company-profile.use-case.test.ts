import { describe, expect, it } from "vitest";
import { Cnpj } from "../../domain/identity/value-objects/cnpj.vo";
import { makeProfile } from "../testing/fixtures";
import { InMemoryProfileRepository } from "../testing/in-memory-profile.repository";
import { GetCompanyProfileUseCase } from "./get-company-profile.use-case";
import { DEFAULT_ANNUAL_CEILING_CENTS } from "./identity.dto";

describe("GetCompanyProfileUseCase", () => {
  it("devolve null quando o usuário ainda não preencheu o perfil", async () => {
    const useCase = new GetCompanyProfileUseCase(new InMemoryProfileRepository());

    expect(await useCase.execute()).toBeNull();
  });

  it("devolve o perfil em formato simples, com o CNPJ mascarado", async () => {
    const useCase = new GetCompanyProfileUseCase(new InMemoryProfileRepository(makeProfile()));

    expect(await useCase.execute()).toEqual({
      businessName: "Padaria Exemplo",
      cnpj: "11.222.333/0001-81",
      annualCeilingCents: 8_100_000,
      monthlyDasAmountCents: 7_000,
    });
  });

  it("devolve cnpj nulo quando o perfil não tem CNPJ", async () => {
    const profile = makeProfile({ cnpj: null });
    const useCase = new GetCompanyProfileUseCase(new InMemoryProfileRepository(profile));

    const dto = await useCase.execute();

    expect(dto?.cnpj).toBeNull();
  });

  it("devolve o CNPJ alfanumérico mascarado", async () => {
    const profile = makeProfile({ cnpj: Cnpj.of("12ABC34501DE35") });
    const useCase = new GetCompanyProfileUseCase(new InMemoryProfileRepository(profile));

    const dto = await useCase.execute();

    expect(dto?.cnpj).toBe("12.ABC.345/01DE-35");
  });

  it("expõe o teto padrão de R$ 81.000,00 em centavos para o formulário", () => {
    expect(DEFAULT_ANNUAL_CEILING_CENTS).toBe(8_100_000);
  });
});