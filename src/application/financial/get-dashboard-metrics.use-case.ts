import type { TransactionReadRepository } from "../../domain/financial/repositories/transaction.repository";
import { DEFAULT_ANNUAL_CEILING } from "../../domain/identity/entities/company-profile.entity";
import type { ProfileRepository } from "../../domain/identity/repositories/profile.repository";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import type { MeiRevenueThermometerService } from "../../domain/tax-compliance/services/mei-thermometer.service";
import {
  toCategoryTotalDto,
  toThermometerDto,
  toTotalsDto,
  type DashboardMetricsDto,
} from "./financial.dto";

export interface GetDashboardMetricsInput {
  /** De 1 a 12. */
  readonly month: number;
  readonly year: number;
}

/**
 * Reúne os números do painel. Cruza o livro-caixa (financial), o teto do perfil
 * (identity) e o termômetro MEI (tax-compliance); quem orquestra os três é esta
 * camada, e os contextos não se conhecem.
 */
export class GetDashboardMetricsUseCase {
  private readonly transactions: TransactionReadRepository;
  private readonly profiles: ProfileRepository;
  private readonly thermometer: MeiRevenueThermometerService;

  constructor(
    transactions: TransactionReadRepository,
    profiles: ProfileRepository,
    thermometer: MeiRevenueThermometerService,
  ) {
    this.transactions = transactions;
    this.profiles = profiles;
    this.thermometer = thermometer;
  }

  async execute(input: GetDashboardMetricsInput): Promise<DashboardMetricsDto> {
    const period = CompetencePeriod.of(input.month, input.year);

    const [monthlyTotals, incomeByCategory, expenseByCategory, profile] = await Promise.all([
      this.transactions.getMonthlyTotals(period.year),
      this.transactions.getTotalsByCategory(period, "INCOME"),
      this.transactions.getTotalsByCategory(period, "EXPENSE"),
      this.profiles.find(),
    ]);

    // O repositório devolve só os meses com movimento; aqui completamos os 12.
    const totalsOf = (target: CompetencePeriod) => {
      const found = monthlyTotals.find((entry) => entry.period.equals(target));
      return {
        income: found?.income ?? Money.zero(),
        expense: found?.expense ?? Money.zero(),
      };
    };

    const series = CompetencePeriod.allOfYear(period.year).map((monthPeriod) => ({
      month: monthPeriod.month,
      ...totalsOf(monthPeriod),
    }));
    const current = totalsOf(period);

    const yearIncome = Money.sum(series.map((entry) => entry.income));
    const yearExpense = Money.sum(series.map((entry) => entry.expense));

    // Sem perfil preenchido, o painel funciona com o teto padrão do MEI.
    const ceiling = profile?.annualCeiling ?? DEFAULT_ANNUAL_CEILING;
    const reading = this.thermometer.evaluate(yearIncome, ceiling);

    return {
      month: period.month,
      year: period.year,
      monthTotals: toTotalsDto(current.income, current.expense),
      yearTotals: toTotalsDto(yearIncome, yearExpense),
      monthlySeries: series.map((entry) => ({
        month: entry.month,
        ...toTotalsDto(entry.income, entry.expense),
      })),
      incomeByCategory: incomeByCategory.map(toCategoryTotalDto),
      expenseByCategory: expenseByCategory.map(toCategoryTotalDto),
      thermometer: toThermometerDto(reading),
    };
  }
}