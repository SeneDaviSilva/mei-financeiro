import { Category } from "../../domain/financial/entities/category.entity";
import { Transaction } from "../../domain/financial/entities/transaction.entity";
import {
  CompanyProfile,
  type RestoreCompanyProfileProps,
} from "../../domain/identity/entities/company-profile.entity";
import { Cnpj } from "../../domain/identity/value-objects/cnpj.vo";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";

/*
 * Dados de exemplo para os testes da camada de aplicação. Não é código de produção.
 */

export const salesCategory = Category.restore({ id: "cat-sales", name: "Vendas", type: "INCOME" });
export const servicesCategory = Category.restore({
  id: "cat-services",
  name: "Serviços",
  type: "INCOME",
});
export const suppliesCategory = Category.restore({
  id: "cat-supplies",
  name: "Insumos",
  type: "EXPENSE",
});
export const rentCategory = Category.restore({ id: "cat-rent", name: "Aluguel", type: "EXPENSE" });

export function allCategories(): Category[] {
  return [salesCategory, servicesCategory, suppliesCategory, rentCategory];
}

/** Entrada com id fixo. A descrição é "Entrada <id>". */
export function income(
  id: string,
  amountCents: number,
  isoDate: string,
  category: Category = salesCategory,
): Transaction {
  return Transaction.restore({
    id,
    type: "INCOME",
    amount: Money.fromCents(amountCents),
    date: CalendarDate.fromISO(isoDate),
    description: `Entrada ${id}`,
    category,
  });
}

/** Saída com id fixo. A descrição é "Saída <id>". */
export function expense(
  id: string,
  amountCents: number,
  isoDate: string,
  category: Category = suppliesCategory,
): Transaction {
  return Transaction.restore({
    id,
    type: "EXPENSE",
    amount: Money.fromCents(amountCents),
    date: CalendarDate.fromISO(isoDate),
    description: `Saída ${id}`,
    category,
  });
}

/** Perfil completo: teto de R$ 81.000,00, DAS de R$ 70,00 e CNPJ válido. */
export function makeProfile(overrides: Partial<RestoreCompanyProfileProps> = {}): CompanyProfile {
  return CompanyProfile.restore({
    businessName: "Padaria Exemplo",
    cnpj: Cnpj.of("11.222.333/0001-81"),
    annualCeiling: Money.fromCents(8_100_000),
    monthlyDasAmount: Money.fromCents(7_000),
    ...overrides,
  });
}