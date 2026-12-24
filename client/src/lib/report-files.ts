import { markdownToPdf } from "@shared/pdf";
import { cellText, reportToCsv, reportToMarkdown, type Report } from "@shared/report";
import { tr } from "@/i18n/core";

export const REPORT_FORMATS = ["pdf", "xlsx", "csv"] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

function download(data: BlobPart, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Gera o ficheiro no navegador, sem pedidos ao servidor. */
export async function downloadReport(r: Report, format: ReportFormat, hideAmounts: boolean, name: string) {
  const filename = `${name}.${format}`;
  if (format === "pdf") {
    const pdf = markdownToPdf(reportToMarkdown(r, hideAmounts), { title: r.title, footer: tr("reports.rodape_app") });
    download(pdf as BlobPart, "application/pdf", filename);
  } else if (format === "csv") {
    // o BOM faz o Excel ler os acentos
    download("\uFEFF" + reportToCsv(r, hideAmounts), "text/csv;charset=utf-8", filename);
  } else {
    const XLSX = await import("xlsx"); // só se carrega quando é preciso
    const wb = XLSX.utils.book_new();
    r.sections.forEach((s, i) => {
      const rows = s.rows.map((row) => row.map((c) => (c && typeof c === "object" && "eur" in c && !hideAmounts ? c.eur : cellText(c, hideAmounts))));
      const sheet = XLSX.utils.aoa_to_sheet([s.head, ...rows]);
      sheet["!cols"] = s.head.map(() => ({ wch: 20 }));
      // o Excel limita os nomes das folhas a 31 caracteres e recusa alguns sinais
      XLSX.utils.book_append_sheet(wb, sheet, `${i + 1}. ${s.title.replace(/[\\/?*[\]:]/g, " ")}`.slice(0, 31));
    });
    download(XLSX.write(wb, { type: "array", bookType: "xlsx" }), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", filename);
  }
}
