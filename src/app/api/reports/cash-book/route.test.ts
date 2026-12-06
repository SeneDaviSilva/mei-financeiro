import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExportCashBookUseCase } from "../../../../application/financial/export-cash-book.use-case";
import { FakeReportExporter } from "../../../../application/testing/fake-report-exporter";
import { makeProfile } from "../../../../application/testing/fixtures";
import { InMemoryProfileRepository } from "../../../../application/testing/in-memory-profile.repository";
import { InMemoryTransactionRepository } from "../../../../application/testing/in-memory-transaction.repository";

const { requireAuthMock, makeUseCasesMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  makeUseCasesMock: vi.fn(),
}));

vi.mock("../../../../infrastructure/auth/require-auth", () => ({
  requireAuth: requireAuthMock,
}));

vi.mock("../../../../infrastructure/factories/make-use-cases", () => ({
  makeUseCases: makeUseCasesMock,
}));

import { GET } from "./route";

describe("GET /api/reports/cash-book", () => {
  beforeEach(() => {
    requireAuthMock.mockReset();
    requireAuthMock.mockResolvedValue("user-123");
    makeUseCasesMock.mockReset();
  });

  it("exige autenticação antes de gerar o relatório", async () => {
    requireAuthMock.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(
      GET(new Request("http://localhost:3000/api/reports/cash-book?month=5&year=2026")),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("retorna 400 quando mês ou ano são inválidos", async () => {
    const response = await GET(
      new Request("http://localhost:3000/api/reports/cash-book?month=abc&year=2026"),
    );

    expect(response.status).toBe(400);
  });

  it("retorna 422 com mensagem amigável quando o perfil da empresa não foi preenchido", async () => {
    const useCases = {
      exportCashBook: new ExportCashBookUseCase(
        new InMemoryTransactionRepository(),
        new InMemoryProfileRepository(null),
        new FakeReportExporter(),
      ),
    };
    makeUseCasesMock.mockResolvedValue(useCases);

    const response = await GET(
      new Request("http://localhost:3000/api/reports/cash-book?month=5&year=2026"),
    );

    expect(response.status).toBe(422);
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain("perfil do negócio");
  });

  it("retorna o arquivo XLSX com cabeçalhos de download quando o perfil existe", async () => {
    const useCases = {
      exportCashBook: new ExportCashBookUseCase(
        new InMemoryTransactionRepository(),
        new InMemoryProfileRepository(makeProfile()),
        new FakeReportExporter(),
      ),
    };
    makeUseCasesMock.mockResolvedValue(useCases);

    const response = await GET(
      new Request("http://localhost:3000/api/reports/cash-book?month=5&year=2026"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/plain");
    expect(response.headers.get("Content-Disposition")).toContain(
      "livro-caixa-teste.txt",
    );
    const body = new Uint8Array(await response.arrayBuffer());
    expect(Array.from(body)).toEqual([1, 2, 3]);
  });
});
