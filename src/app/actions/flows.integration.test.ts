import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateTransactionUseCase } from "../../application/financial/create-transaction.use-case";
import { DeleteTransactionUseCase } from "../../application/financial/delete-transaction.use-case";
import { ExportCashBookUseCase } from "../../application/financial/export-cash-book.use-case";
import { GetDashboardMetricsUseCase } from "../../application/financial/get-dashboard-metrics.use-case";
import { ListTransactionsUseCase } from "../../application/financial/list-transactions.use-case";
import { UpdateTransactionUseCase } from "../../application/financial/update-transaction.use-case";
import { GetCompanyProfileUseCase } from "../../application/identity/get-company-profile.use-case";
import { UpdateCompanyProfileUseCase } from "../../application/identity/update-company-profile.use-case";
import { ListAnnualDasUseCase } from "../../application/tax-compliance/list-annual-das.use-case";
import { ToggleDasPaymentUseCase } from "../../application/tax-compliance/toggle-das-payment.use-case";
import { FixedClock } from "../../application/testing/fixed-clock";
import { InMemoryCategoryRepository } from "../../application/testing/in-memory-category.repository";
import { InMemoryDasGuideRepository } from "../../application/testing/in-memory-das-guide.repository";
import { InMemoryProfileRepository } from "../../application/testing/in-memory-profile.repository";
import { InMemoryTransactionRepository } from "../../application/testing/in-memory-transaction.repository";
import { Category } from "../../domain/financial/entities/category.entity";
import { MeiRevenueThermometerService } from "../../domain/tax-compliance/services/mei-thermometer.service";
import { XlsxReportExporter } from "../../infrastructure/export/xlsx-report.exporter";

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

import { GET as exportCashBookRoute } from "../api/reports/cash-book/route";
import { toggleDasPaymentAction } from "./das";
import { updateCompanyProfileAction } from "./profile";
import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from "./transactions";

const SERVICES_CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const RENT_CATEGORY_ID = "22222222-2222-4222-8222-222222222222";

function buildInMemoryUseCases() {
  const clock = new FixedClock("2026-06-15");
  const categories = new InMemoryCategoryRepository([
    Category.restore({
      id: SERVICES_CATEGORY_ID,
      name: "Prestação de serviços",
      type: "INCOME",
    }),
    Category.restore({
      id: RENT_CATEGORY_ID,
      name: "Aluguel",
      type: "EXPENSE",
    }),
  ]);
  const transactions = new InMemoryTransactionRepository();
  const dasGuides = new InMemoryDasGuideRepository();
  const profiles = new InMemoryProfileRepository(null);
  const thermometer = new MeiRevenueThermometerService();
  const exporter = new XlsxReportExporter();

  return {
    clock,
    createTransaction: new CreateTransactionUseCase(transactions, categories),
    updateTransaction: new UpdateTransactionUseCase(transactions, categories),
    deleteTransaction: new DeleteTransactionUseCase(transactions),
    listTransactions: new ListTransactionsUseCase(transactions),
    getDashboardMetrics: new GetDashboardMetricsUseCase(
      transactions,
      profiles,
      thermometer,
    ),
    exportCashBook: new ExportCashBookUseCase(transactions, profiles, exporter),
    listAnnualDas: new ListAnnualDasUseCase(dasGuides, profiles, clock),
    toggleDasPayment: new ToggleDasPaymentUseCase(dasGuides, clock),
    getCompanyProfile: new GetCompanyProfileUseCase(profiles),
    updateCompanyProfile: new UpdateCompanyProfileUseCase(profiles),
  };
}

describe("fluxos integrados da aplicação", () => {
  let useCases: ReturnType<typeof buildInMemoryUseCases>;

  beforeEach(() => {
    requireAuthMock.mockReset();
    revalidatePathMock.mockClear();
    useCases = buildInMemoryUseCases();
    makeUseCasesMock.mockReset();
    makeUseCasesMock.mockResolvedValue(useCases);
  });

  it("bloqueia todas as rotas e ações protegidas quando o usuário não está autenticado", async () => {
    requireAuthMock.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(updateCompanyProfileAction({})).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    await expect(createTransactionAction({})).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    await expect(updateTransactionAction({})).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    await expect(deleteTransactionAction({})).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    await expect(toggleDasPaymentAction({})).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    await expect(
      exportCashBookRoute(
        new Request("http://localhost:3000/api/reports/cash-book?month=6&year=2026"),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("executa o ciclo completo: perfil MEI -> 12 guias DAS -> lançamentos -> dashboard -> exportação XLSX", async () => {
    requireAuthMock.mockResolvedValue("user-mei-1");

    const profileRes = await updateCompanyProfileAction({
      businessName: "Studio Sene MEI",
      cnpj: "11.222.333/0001-81",
      annualCeiling: "81.000,00",
      monthlyDasAmount: "75,90",
    });
    expect(profileRes.ok).toBe(true);

    const guides = await useCases.listAnnualDas.execute({ year: 2026 });
    expect(guides).toHaveLength(12);
    expect(guides[0]?.amountCents).toBe(7_590);

    const mayGuide = guides[4]!;
    const toggleRes = await toggleDasPaymentAction({
      id: mayGuide.id,
      paid: true,
    });
    expect(toggleRes.ok).toBe(true);
    if (!toggleRes.ok) return;
    expect(toggleRes.data.status).toBe("PAID");
    expect(toggleRes.data.paidOn).toBe("2026-06-15");

    const incomeRes = await createTransactionAction({
      type: "INCOME",
      amountCents: 6_500_000,
      date: "2026-06-10",
      description: "Projeto anual de consultoria",
      categoryId: SERVICES_CATEGORY_ID,
    });
    expect(incomeRes.ok).toBe(true);
    if (!incomeRes.ok) return;

    const expenseRes = await createTransactionAction({
      type: "EXPENSE",
      amountCents: 120_000,
      date: "2026-06-12",
      description: "Aluguel do escritório",
      categoryId: RENT_CATEGORY_ID,
    });
    expect(expenseRes.ok).toBe(true);
    if (!expenseRes.ok) return;

    const updatedExpense = await updateTransactionAction({
      id: expenseRes.data.id,
      amountCents: 150_000,
      date: "2026-06-12",
      description: "Aluguel atualizado",
      categoryId: RENT_CATEGORY_ID,
    });
    expect(updatedExpense.ok).toBe(true);

    const metrics = await useCases.getDashboardMetrics.execute({
      month: 6,
      year: 2026,
    });
    expect(metrics.monthTotals).toEqual({
      incomeCents: 6_500_000,
      expenseCents: 150_000,
      balanceCents: 6_350_000,
    });
    expect(metrics.thermometer.status).toBe("WARNING");
    expect(metrics.incomeByCategory[0]?.categoryName).toBe("Prestação de serviços");
    expect(metrics.expenseByCategory[0]?.totalCents).toBe(150_000);

    const exportResponse = await exportCashBookRoute(
      new Request("http://localhost:3000/api/reports/cash-book?month=6&year=2026"),
    );
    expect(exportResponse.status).toBe(200);
    expect(exportResponse.headers.get("Content-Disposition")).toContain(
      "livro-caixa-2026-06.xlsx",
    );
    const bytes = new Uint8Array(await exportResponse.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    const deleteRes = await deleteTransactionAction({ id: expenseRes.data.id });
    expect(deleteRes).toEqual({ ok: true, data: undefined });

    const remainingTransactions = await useCases.listTransactions.execute({
      month: 6,
      year: 2026,
    });
    expect(remainingTransactions).toHaveLength(1);
    expect(remainingTransactions[0]?.id).toBe(incomeRes.data.id);
  });
});
