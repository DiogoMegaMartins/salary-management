import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { MonthClosure } from "@shared/schema";
import { tr } from "@/i18n/core";
import { FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAppState, type Derived } from "@/lib/app";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildAnnualReportPdf, buildMonthlyReportPdf, downloadPdf } from "@/lib/monthly-report";

/**
 * SM-010: relatório mensal/periódico arquivável. Gera um PDF a partir
 * dos dados já carregados no cliente e do período filtrado ativo — não faz
 * nenhuma chamada de escrita ao servidor.
 */
export function MonthlyReportDialog({ d }: { d: Derived }) {
  const { data } = useAppState();
  const closures = useQuery<MonthClosure[]>({ queryKey: ["/api/closures"], staleTime: 0 });
  const [open, setOpen] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [scope, setScope] = useState<string>("periodo"); // "periodo" ou um ano

  const generatePdf = () => {
    if (!data) return;
    const stamp = new Date().toISOString().slice(0, 10);
    if (scope === "periodo") {
      downloadPdf(buildMonthlyReportPdf(d, data.categories, { hideAmounts, closures: closures.data }), `relatorio-particao-salario-${stamp}.pdf`);
    } else {
      downloadPdf(buildAnnualReportPdf(d, Number(scope), { hideAmounts }), `relatorio-anual-${scope}-particao-salario.pdf`);
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 max-md:min-w-11" data-testid="button-open-report">
          <FileText className="h-3.5 w-3.5" />
          <span className="max-md:sr-only">{tr("monthly_report_dialog.relatorio")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent data-testid="dialog-monthly-report">
        <DialogHeader>
          <DialogTitle>{tr("monthly_report_dialog.gerar_relatorio_do_periodo")}</DialogTitle>
          <DialogDescription>
            {tr("monthly_report_dialog.descricao", { periodo: d.periodLabel })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">{tr("monthly_report_dialog.o_que_incluir")}</Label>
          <Select value={scope} onValueChange={setScope}>
            <SelectTrigger aria-label={tr("monthly_report_dialog.ambito_do_relatorio")} className="h-9 text-sm" data-testid="select-report-scope"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="periodo">{tr("monthly_report_dialog.periodo_filtrado", { periodo: d.periodLabel })}</SelectItem>
              {[...d.years].sort((a, b) => b - a).map((y) => <SelectItem key={y} value={String(y)}>{tr("monthly_report_dialog.anual", { ano: y })}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
          <div>
            <Label htmlFor="hide-amounts" className="text-sm font-medium">
              {tr("monthly_report_dialog.ocultar_valores_de_patrimonio")}
            </Label>
            <p className="text-xs text-muted-foreground">
              {tr("monthly_report_dialog.substitui_os_montantes_em_euros_por_ma")}
            </p>
          </div>
          <Switch
            id="hide-amounts"
            checked={hideAmounts}
            onCheckedChange={setHideAmounts}
            data-testid="switch-hide-amounts"
          />
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {tr("monthly_report_dialog.cancelar")}
          </Button>
          <Button onClick={generatePdf} data-testid="button-generate-report-pdf">
            {tr("monthly_report_dialog.descarregar_pdf")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
