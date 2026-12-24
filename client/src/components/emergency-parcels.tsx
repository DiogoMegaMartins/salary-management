import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { categoryKey } from "@shared/calc";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";

/** As parcelas que contam como reserva de emergência: um só botão, que abre a lista com pesquisa. */
export function EmergencyParcels({ parcels, value, onChange }: { parcels: { id: number; name: string }[]; value: string; onChange: (ids: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ids = value.split(",").map((x) => x.trim()).filter(Boolean);
  const chosen = parcels.filter((p) => ids.includes(String(p.id)));
  const found = parcels.filter((p) => categoryKey(p.name).includes(categoryKey(query)));
  const toggle = (id: string) => onChange((ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]).join(","));
  const label = tr("data.parcelas_usadas_como_reserva_de_emerge");
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setQuery(""); }} data-testid="button-emergency-parcels"
        className="flex h-10 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        {tr("reserva.escolhidas", { n: chosen.length })}
        <ChevronDown className={cn("size-4 text-muted-foreground", open && "rotate-180")} aria-hidden="true" />
      </button>
      <p className="text-xs text-muted-foreground wrap-break-word">{chosen.length ? chosen.map((p) => p.name).join(", ") : tr("data.seleciona_uma_ou_mais_parcelas_ex_fund")}</p>
      {open && (
        <div className="max-w-sm rounded-lg border border-border p-1.5">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("reserva.procurar")} aria-label={tr("reserva.procurar")} className="h-10" />
          <div className="mt-1 max-h-60 overflow-y-auto" role="group" aria-label={label}>
            {found.map((p) => (
              <label key={p.id} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm hover:bg-muted pointer-coarse:min-h-11">
                <input type="checkbox" className="size-4 accent-primary" checked={ids.includes(String(p.id))} onChange={() => toggle(String(p.id))} data-testid={`button-emergency-parcel-${p.id}`} />
                <span className="min-w-0 wrap-break-word">{p.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
