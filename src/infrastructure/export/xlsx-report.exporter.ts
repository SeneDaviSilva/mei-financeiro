import * as XLSX from "xlsx";
import type {
  CashBookReport,
  ExportedFile,
  IReportExporter,
} from "../../application/ports/report-exporter.port";

const SHEET_NAME = "Livro-Caixa";
const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const CURRENCY_FORMAT = "R$ #,##0.00";
const FIRST_ENTRY_ROW = 6;
const AMOUNT_COLUMN_INDEX = 4;
const TOTALS_ROW_COUNT = 3;

function applyCurrencyFormat(worksheet: XLSX.WorkSheet, rowIndex: number): void {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: AMOUNT_COLUMN_INDEX });
  const cell = worksheet[address] as XLSX.CellObject | undefined;
  if (cell) {
    cell.z = CURRENCY_FORMAT;
  }
}

/**
 * Exportador do livro-caixa mensal para planilha Excel (.xlsx) usando SheetJS.
 */
export class XlsxReportExporter implements IReportExporter {
  async exportCashBook(report: CashBookReport): Promise<ExportedFile> {
    const entryRows: (string | number)[][] = report.rows.map((row) => [
      row.date.toString(),
      row.description,
      row.categoryName,
      row.type === "INCOME" ? "Entrada" : "Saída",
      row.amount.toDecimal(),
    ]);

    const sheetData: (string | number)[][] = [
      ["Livro-Caixa Mensal", ""],
      ["Empresa", report.businessName],
      ["CNPJ", report.cnpj ? report.cnpj.toMasked() : "Não informado"],
      ["Competência", report.period.toString()],
      [],
      ["Data", "Descrição", "Categoria", "Tipo", "Valor (R$)"],
      ...entryRows,
      [],
      ["", "", "", "Total de Entradas (R$)", report.totalIncome.toDecimal()],
      ["", "", "", "Total de Saídas (R$)", report.totalExpense.toDecimal()],
      ["", "", "", "Saldo do Período (R$)", report.balance.toDecimal()],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

    for (
      let rowIndex = FIRST_ENTRY_ROW;
      rowIndex < FIRST_ENTRY_ROW + report.rows.length;
      rowIndex += 1
    ) {
      applyCurrencyFormat(worksheet, rowIndex);
    }

    const totalsStartRow = FIRST_ENTRY_ROW + report.rows.length + 1;
    for (let offset = 0; offset < TOTALS_ROW_COUNT; offset += 1) {
      applyCurrencyFormat(worksheet, totalsStartRow + offset);
    }

    worksheet["!cols"] = [
      { wch: 14 },
      { wch: 40 },
      { wch: 26 },
      { wch: 24 },
      { wch: 18 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, SHEET_NAME);

    const buffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    }) as ArrayBuffer;

    const month = String(report.period.month).padStart(2, "0");

    return {
      fileName: `livro-caixa-${report.period.year}-${month}.xlsx`,
      mimeType: XLSX_MIME_TYPE,
      content: new Uint8Array(buffer),
    };
  }
}