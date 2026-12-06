import type { SupabaseClient } from "@supabase/supabase-js";
import { CreateTransactionUseCase } from "../../application/financial/create-transaction.use-case";
import { DeleteTransactionUseCase } from "../../application/financial/delete-transaction.use-case";
import { ExportCashBookUseCase } from "../../application/financial/export-cash-book.use-case";
import { GetDashboardMetricsUseCase } from "../../application/financial/get-dashboard-metrics.use-case";
import { ListCategoriesUseCase } from "../../application/financial/list-categories.use-case";
import { ListTransactionsUseCase } from "../../application/financial/list-transactions.use-case";
import { UpdateTransactionUseCase } from "../../application/financial/update-transaction.use-case";
import { GetCompanyProfileUseCase } from "../../application/identity/get-company-profile.use-case";
import { UpdateCompanyProfileUseCase } from "../../application/identity/update-company-profile.use-case";
import type { IClock } from "../../application/ports/clock.port";
import { ListAnnualDasUseCase } from "../../application/tax-compliance/list-annual-das.use-case";
import { ToggleDasPaymentUseCase } from "../../application/tax-compliance/toggle-das-payment.use-case";
import { MeiRevenueThermometerService } from "../../domain/tax-compliance/services/mei-thermometer.service";
import { SystemClock } from "../clock/system-clock";
import { SupabaseCategoryRepository } from "../database/supabase/repositories/supabase-category.repository";
import { SupabaseDasGuideRepository } from "../database/supabase/repositories/supabase-das-guide.repository";
import { SupabaseProfileRepository } from "../database/supabase/repositories/supabase-profile.repository";
import { SupabaseTransactionRepository } from "../database/supabase/repositories/supabase-transaction.repository";
import { createSupabaseServerClient } from "../database/supabase/server";
import { XlsxReportExporter } from "../export/xlsx-report.exporter";

export interface UseCases {
  readonly clock: IClock;
  readonly createTransaction: CreateTransactionUseCase;
  readonly updateTransaction: UpdateTransactionUseCase;
  readonly deleteTransaction: DeleteTransactionUseCase;
  readonly listTransactions: ListTransactionsUseCase;
  readonly listCategories: ListCategoriesUseCase;
  readonly getDashboardMetrics: GetDashboardMetricsUseCase;
  readonly exportCashBook: ExportCashBookUseCase;
  readonly listAnnualDas: ListAnnualDasUseCase;
  readonly toggleDasPayment: ToggleDasPaymentUseCase;
  readonly getCompanyProfile: GetCompanyProfileUseCase;
  readonly updateCompanyProfile: UpdateCompanyProfileUseCase;
}

const defaultClock = new SystemClock();
const thermometerService = new MeiRevenueThermometerService();
const reportExporter = new XlsxReportExporter();

/**
 * Composition Root síncrono para instanciar os casos de uso a partir de um
 * `SupabaseClient` já resolvido (útil em Server Actions, rotas e testes).
 */
export function createUseCases(
  client: SupabaseClient,
  clock: IClock = defaultClock,
): UseCases {
  const categoryRepository = new SupabaseCategoryRepository(client);
  const transactionRepository = new SupabaseTransactionRepository(
    client,
    categoryRepository,
  );
  const dasGuideRepository = new SupabaseDasGuideRepository(client);
  const profileRepository = new SupabaseProfileRepository(client);

  return {
    clock,
    createTransaction: new CreateTransactionUseCase(
      transactionRepository,
      categoryRepository,
    ),
    updateTransaction: new UpdateTransactionUseCase(
      transactionRepository,
      categoryRepository,
    ),
    deleteTransaction: new DeleteTransactionUseCase(transactionRepository),
    listTransactions: new ListTransactionsUseCase(transactionRepository),
    listCategories: new ListCategoriesUseCase(categoryRepository),
    getDashboardMetrics: new GetDashboardMetricsUseCase(
      transactionRepository,
      profileRepository,
      thermometerService,
    ),
    exportCashBook: new ExportCashBookUseCase(
      transactionRepository,
      profileRepository,
      reportExporter,
    ),
    listAnnualDas: new ListAnnualDasUseCase(
      dasGuideRepository,
      profileRepository,
      clock,
    ),
    toggleDasPayment: new ToggleDasPaymentUseCase(dasGuideRepository, clock),
    getCompanyProfile: new GetCompanyProfileUseCase(profileRepository),
    updateCompanyProfile: new UpdateCompanyProfileUseCase(profileRepository),
  };
}

/**
 * Resolve o cliente Supabase da requisição atual (quando não informado) e
 * devolve os casos de uso configurados.
 */
export async function makeUseCases(client?: SupabaseClient): Promise<UseCases> {
  const resolvedClient = client ?? (await createSupabaseServerClient());
  return createUseCases(resolvedClient);
}