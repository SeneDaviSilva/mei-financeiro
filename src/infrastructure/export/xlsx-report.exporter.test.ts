import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import type { CashBookReport } from "../../application/ports/report-exporter.port";
import { Cnpj } from "../../domain/identity/value-objects/cnpj.vo";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import { XlsxReportExporter } from "./xlsx-report.exporter";

const XLSX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CURRENCY_FORMAT = "R$ #,##0.00";

type SheetRow = readonly (XLSX.CellObject | undefined)[];

function makeReport(overrides: Partial<CashBookReport> = {}): CashBookReport {
  return {
    businessName: "Padaria Exemplo",
    cnpj: Cnpj.of("11.222.333/0001-81"),
    period: CompetencePeriod.of(12, 2026),
    rows: [],
    totalIncome: Money.zero(),
    totalExpense: Money.zero(),
    balance: Money.zero(),
    ...overrides,
  };
}

function readSheetRows(content: Uint8Array): SheetRow[] {
  // cellNF: true é necessário para o SheetJS preencher cell.z ao reler o .xlsx.
  const workbook = XLSX.read(content, { type: "array", cellNF: true });
  expect(workbook.SheetNames).toEqual(["Livro-Caixa"]);

  const sheet = workbook.Sheets["Livro-Caixa"];
  expect(sheet).toBeDefined();

  const ref = sheet["!ref"];
  if (!ref) {
    throw new Error("A planilha gerada não possui intervalo (!ref).");
  }

  const range = XLSX.utils.decode_range(ref);
  const maxCol = Math.max(4, range.e.c);
  const rows: SheetRow[] = [];

  for (let r = 0; r <= range.e.r; r += 1) {
    const row: (XLSX.CellObject | undefined)[] = [];
    for (let c = 0; c <= maxCol; c += 1) {
      const address = XLSX.utils.encode_cell({ c, r });
      const cell: XLSX.CellObject | undefined = sheet[address];
      row.push(cell);
    }
    rows.push(row);
  }

  return rows;
}

function isColumnHeaderRow(row: SheetRow): boolean {
  const values = row
    .slice(0, 5)
    .map((cell) => (cell?.t === "s" && typeof cell.v === "string" ? cell.v.trim() : ""));
  return (
    values[0] === "Data" &&
    values[1] === "Descrição" &&
    values[2] === "Categoria" &&
    values[3] === "Tipo" &&
    /^Valor(\s*\(R\$\))?$/.test(values[4])
  );
}

function findColumnHeaderRowIndex(rows: readonly SheetRow[]): number {
  const index = rows.findIndex(isColumnHeaderRow);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

function extractHeaderTexts(rows: readonly SheetRow[], columnHeaderRowIndex: number): string[] {
  return rows
    .slice(0, columnHeaderRowIndex)
    .flatMap((row) => row)
    .filter((cell): cell is XLSX.CellObject => cell !== undefined && cell.t === "s")
    .map((cell) => String(cell.v ?? ""));
}

function extractEntryRows(
  rows: readonly SheetRow[],
  columnHeaderRowIndex: number,
  totalsStartRowIndex: number,
): SheetRow[] {
  return rows
    .slice(columnHeaderRowIndex + 1, totalsStartRowIndex)
    .filter((row) =>
      row.some((cell) => cell !== undefined && cell.t !== "z" && cell.v !== undefined && cell.v !== ""),
    );
}

function expectTotalRow(
  rows: readonly SheetRow[],
  startRowIndex: number,
  label: string,
  expectedValue: number,
): number {
  const rowIndex = rows.findIndex(
    (row, index) => index >= startRowIndex && row[3]?.t === "s" && row[3]?.v === label,
  );
  expect(rowIndex).toBeGreaterThanOrEqual(startRowIndex);

  const valueCell = rows[rowIndex]?.[4];
  expect(valueCell).toBeDefined();
  expect(valueCell?.t).toBe("n");
  expect(valueCell?.v).toBe(expectedValue);
  return rowIndex;
}

function expectTotalsBlock(
  rows: readonly SheetRow[],
  startRowIndex: number,
  expected: { income: number; expense: number; balance: number },
): number {
  const totalIncomeRow = expectTotalRow(
    rows,
    startRowIndex,
    "Total de Entradas (R$)",
    expected.income,
  );
  const totalExpenseRow = expectTotalRow(
    rows,
    totalIncomeRow + 1,
    "Total de Saídas (R$)",
    expected.expense,
  );
  expectTotalRow(
    rows,
    totalExpenseRow + 1,
    "Saldo do Período (R$)",
    expected.balance,
  );
  return totalIncomeRow;
}

describe("XlsxReportExporter", () => {
  it("gera arquivo .xlsx com aba Livro-Caixa, mimeType correto e fileName para mês de dois dígitos", async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({ period: CompetencePeriod.of(12, 2026) }),
    );

    expect(result.fileName).toBe("livro-caixa-2026-12.xlsx");
    expect(result.mimeType).toBe(XLSX_MIME_TYPE);
    expect(result.content).toBeInstanceOf(Uint8Array);
    readSheetRows(result.content);
  });

  it("gera fileName e competência com zero à esquerda para mês de um dígito", async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({ period: CompetencePeriod.of(3, 2026) }),
    );

    expect(result.fileName).toBe("livro-caixa-2026-03.xlsx");

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);
    const headerTexts = extractHeaderTexts(rows, columnHeaderRow);
    expect(headerTexts.some((text) => text.includes("03/2026"))).toBe(true);
  });

  it("inclui businessName, CNPJ numérico mascarado e competência no cabeçalho", async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({
        businessName: "Padaria Exemplo",
        cnpj: Cnpj.of("11222333000181"),
        period: CompetencePeriod.of(12, 2026),
      }),
    );

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);
    const headerTexts = extractHeaderTexts(rows, columnHeaderRow);

    expect(headerTexts.some((text) => text.includes("Padaria Exemplo"))).toBe(true);
    expect(headerTexts.some((text) => text.includes("11.222.333/0001-81"))).toBe(true);
    expect(headerTexts.some((text) => text.includes("12/2026"))).toBe(true);
  });

  it("inclui CNPJ alfanumérico mascarado em maiúsculas no cabeçalho", async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({
        cnpj: Cnpj.of("12.abc.345/01de-35"),
      }),
    );

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);
    const headerTexts = extractHeaderTexts(rows, columnHeaderRow);

    expect(headerTexts.some((text) => text.includes("12.ABC.345/01DE-35"))).toBe(true);
  });

  it('exibe "Não informado" no cabeçalho quando o CNPJ é nulo', async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(makeReport({ cnpj: null }));

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);
    const headerTexts = extractHeaderTexts(rows, columnHeaderRow);

    expect(headerTexts.some((text) => text.includes("Não informado"))).toBe(true);
  });

  it("escreve linhas de lançamentos com data DD/MM/AAAA, tipo em português e coluna E como número formatado", async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({
        rows: [
          {
            date: CalendarDate.fromISO("2026-12-01"),
            description: "Venda no balcão",
            categoryName: "Vendas de produtos",
            type: "INCOME",
            amount: Money.fromCents(15_075),
          },
          {
            date: CalendarDate.fromISO("2026-12-05"),
            description: "Compra de farinha",
            categoryName: "Mercadorias e insumos",
            type: "EXPENSE",
            amount: Money.fromCents(4_025),
          },
        ],
        totalIncome: Money.fromCents(15_075),
        totalExpense: Money.fromCents(4_025),
        balance: Money.fromCents(11_050),
      }),
    );

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);
    const totalIncomeRow = expectTotalsBlock(rows, columnHeaderRow + 1, {
      income: 150.75,
      expense: 40.25,
      balance: 110.5,
    });

    const entryRows = extractEntryRows(rows, columnHeaderRow, totalIncomeRow);
    expect(entryRows).toHaveLength(2);

    const [firstRow, secondRow] = entryRows;

    expect(firstRow[0]?.t).toBe("s");
    expect(firstRow[0]?.v).toBe("01/12/2026");
    expect(firstRow[1]?.t).toBe("s");
    expect(firstRow[1]?.v).toBe("Venda no balcão");
    expect(firstRow[1]?.f).toBeUndefined();
    expect(firstRow[2]?.t).toBe("s");
    expect(firstRow[2]?.v).toBe("Vendas de produtos");
    expect(firstRow[3]?.t).toBe("s");
    expect(firstRow[3]?.v).toBe("Entrada");
    expect(firstRow[4]?.t).toBe("n");
    expect(firstRow[4]?.v).toBe(150.75);
    expect(firstRow[4]?.z).toBe(CURRENCY_FORMAT);

    expect(secondRow[0]?.t).toBe("s");
    expect(secondRow[0]?.v).toBe("05/12/2026");
    expect(secondRow[1]?.t).toBe("s");
    expect(secondRow[1]?.v).toBe("Compra de farinha");
    expect(secondRow[1]?.f).toBeUndefined();
    expect(secondRow[2]?.t).toBe("s");
    expect(secondRow[2]?.v).toBe("Mercadorias e insumos");
    expect(secondRow[3]?.t).toBe("s");
    expect(secondRow[3]?.v).toBe("Saída");
    expect(secondRow[4]?.t).toBe("n");
    expect(secondRow[4]?.v).toBe(40.25);
    expect(secondRow[4]?.z).toBe(CURRENCY_FORMAT);
  });

  it("escreve totais na coluna D/E como números reais, incluindo saldo negativo", async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({
        rows: [
          {
            date: CalendarDate.fromISO("2026-12-01"),
            description: "Serviço avulso",
            categoryName: "Prestação de serviços",
            type: "INCOME",
            amount: Money.fromCents(15_075),
          },
          {
            date: CalendarDate.fromISO("2026-12-08"),
            description: "Aluguel da sala",
            categoryName: "Aluguel e condomínio",
            type: "EXPENSE",
            amount: Money.fromCents(20_000),
          },
        ],
        totalIncome: Money.fromCents(15_075),
        totalExpense: Money.fromCents(20_000),
        balance: Money.fromCents(-4_925),
      }),
    );

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);

    expectTotalsBlock(rows, columnHeaderRow + 1, {
      income: 150.75,
      expense: 200,
      balance: -49.25,
    });
  });

  it("gera .xlsx válido para mês sem lançamentos com cabeçalho, linha de colunas e 3 totais iguais a 0", async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({
        rows: [],
        totalIncome: Money.zero(),
        totalExpense: Money.zero(),
        balance: Money.zero(),
      }),
    );

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);
    const headerTexts = extractHeaderTexts(rows, columnHeaderRow);

    expect(headerTexts.some((text) => text.includes("Padaria Exemplo"))).toBe(true);
    expect(headerTexts.some((text) => text.includes("11.222.333/0001-81"))).toBe(true);
    expect(headerTexts.some((text) => text.includes("12/2026"))).toBe(true);

    const totalIncomeRow = expectTotalsBlock(rows, columnHeaderRow + 1, {
      income: 0,
      expense: 0,
      balance: 0,
    });

    const entryRows = extractEntryRows(rows, columnHeaderRow, totalIncomeRow);
    expect(entryRows).toHaveLength(0);
  });

  it('mantém descrição iniciada por "=1+1" como texto literal, não fórmula', async () => {
    const exporter = new XlsxReportExporter();

    const result = await exporter.exportCashBook(
      makeReport({
        rows: [
          {
            date: CalendarDate.fromISO("2026-12-10"),
            description: "=1+1",
            categoryName: "Vendas de produtos",
            type: "INCOME",
            amount: Money.fromCents(1_000),
          },
        ],
        totalIncome: Money.fromCents(1_000),
        balance: Money.fromCents(1_000),
      }),
    );

    const rows = readSheetRows(result.content);
    const columnHeaderRow = findColumnHeaderRowIndex(rows);
    const totalIncomeRow = expectTotalsBlock(rows, columnHeaderRow + 1, {
      income: 10,
      expense: 0,
      balance: 10,
    });

    const entryRows = extractEntryRows(rows, columnHeaderRow, totalIncomeRow);
    expect(entryRows).toHaveLength(1);

    const descriptionCell = entryRows[0][1];
    expect(descriptionCell?.t).toBe("s");
    expect(descriptionCell?.v).toBe("=1+1");
    expect(descriptionCell?.f).toBeUndefined();
  });
});