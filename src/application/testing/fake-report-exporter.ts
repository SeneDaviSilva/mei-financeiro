import type {
  CashBookReport,
  ExportedFile,
  IReportExporter,
} from "../ports/report-exporter.port";

/** Exportador falso: guarda os relatórios recebidos para os testes conferirem. */
export class FakeReportExporter implements IReportExporter {
  readonly reports: CashBookReport[] = [];

  async exportCashBook(report: CashBookReport): Promise<ExportedFile> {
    this.reports.push(report);
    return {
      fileName: "livro-caixa-teste.txt",
      mimeType: "text/plain",
      content: new Uint8Array([1, 2, 3]),
    };
  }
}