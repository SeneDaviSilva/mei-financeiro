import type { CategoryDto } from "../../application/financial/financial.dto";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const MIN_URL_YEAR = 2000;
const MAX_URL_YEAR = 2100;

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseMonthParam(
  raw: string | string[] | undefined,
  fallbackMonth: number,
): number {
  const value = firstParam(raw);
  if (!value || !/^\d+$/.test(value)) {
    return fallbackMonth;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 12
    ? parsed
    : fallbackMonth;
}

export function parseOptionalMonthParam(
  raw: string | string[] | undefined,
): number | undefined {
  const value = firstParam(raw);
  if (!value || !/^\d+$/.test(value)) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 12
    ? parsed
    : undefined;
}

export function parseYearParam(
  raw: string | string[] | undefined,
  fallbackYear: number,
): number {
  const value = firstParam(raw);
  if (!value || !/^\d{4}$/.test(value)) {
    return fallbackYear;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= MIN_URL_YEAR && parsed <= MAX_URL_YEAR
    ? parsed
    : fallbackYear;
}

export function parseOptionalYearParam(
  raw: string | string[] | undefined,
): number | undefined {
  const value = firstParam(raw);
  if (!value || !/^\d{4}$/.test(value)) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= MIN_URL_YEAR && parsed <= MAX_URL_YEAR
    ? parsed
    : undefined;
}

export function parseTransactionTypeParam(
  raw: string | string[] | undefined,
): CategoryDto["type"] | undefined {
  const value = firstParam(raw);
  return value === "INCOME" || value === "EXPENSE" ? value : undefined;
}

export function parseCategoryIdParam(
  raw: string | string[] | undefined,
  categories: readonly CategoryDto[],
  type?: CategoryDto["type"],
): string | undefined {
  const value = firstParam(raw);
  if (!value) {
    return undefined;
  }

  const match = categories.find(
    (category) => category.id === value && (!type || category.type === type),
  );

  return match?.id;
}

export function buildAvailableYears(
  currentYear: number,
  selectedYear?: number,
): number[] {
  const years = new Set<number>();

  for (let year = currentYear - 4; year <= currentYear + 1; year += 1) {
    years.add(year);
  }

  if (selectedYear !== undefined) {
    years.add(selectedYear);
  }

  return Array.from(years).sort((a, b) => b - a);
}
