import { useEffect, useState } from "react";
import { tr, currentLocale } from "@/i18n/core";
import { enableOffline, offlineInfo, syncOffline, forgetOffline, discardPendingOffline, exportOffline, reviewConflict, applyReviewedConflict, type ConflictReview } from "@/lib/offline";
import { getAccessCode } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { comoErro } from "@/lib/erro";
import { useConfirm } from "@/components/confirm";

export function OfflineStatus() {
  const [info, setInfo] = useState(offlineInfo);
  const [review, setReview] = useState<ConflictReview | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const update = () => setInfo(offlineInfo());
    window.addEventListener("sm:offline", update);
    return () => window.removeEventListener("sm:offline", update);
  }, []);
  if (!info.enabled && info.online && !info.lockedCopy) return null;
  return <div className="flex flex-wrap items-center gap-2 text-xs" role="status" data-testid="offline-status">
    <span>{!info.online ? tr("offline_status.sem_internet") : info.syncing ? tr("offline_status.a_sincronizar") : info.count ? tr("offline_status.guardado_neste_dispositivo") : tr("offline_status.sincronizado")}
      {info.count > 0 ? ` · ${tr("offline_status.por_sincronizar", { n: info.count })}` : ""}</span>
    {info.at && <span className="text-muted-foreground">{tr("offline_status.copia")} {new Date(info.at).toLocaleString(currentLocale())}</span>}
    {info.count > 0 && <Button variant="outline" size="sm" disabled={!info.online || info.syncing} onClick={() => void syncOffline()} data-testid="button-sync">{tr("offline_status.sincronizar_agora")}</Button>}
    {info.conflict && <Button variant="outline" size="sm" disabled={!info.online || busy} data-testid="button-review-conflict" onClick={async () => { setReviewError(""); try { setReview(await reviewConflict()); } catch (e) { setReviewError(comoErro(e).message); } }}>{tr("offline_status.rever_conflito")}</Button>}
    {info.lockedCopy && !info.enabled && <span className="w-full text-destructive" role="alert" data-testid="offline-locked-copy">{tr("offline_status.copia_outro_codigo")}</span>}
    {info.error && <span className="w-full text-destructive" role="alert">{info.error}</span>}
    {reviewError && <span className="w-full text-destructive" role="alert">{reviewError}</span>}
    <Dialog open={!!review} onOpenChange={open => !open && setReview(null)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{tr("offline_status.rever_alteracoes_em_conflito")}</DialogTitle><DialogDescription>{tr("offline_status.o_servidor_mudou_desde_a_copia_offline")}</DialogDescription></DialogHeader>
        <div className="space-y-3" data-testid="conflict-review">
          {review?.operations.map((op, i) => {
            const parts = op.url.split("/");
            const monthId = op.data.monthId ?? Number(parts[3]);
            const month = review.state.months.find((m) => m.id === monthId);
            const parcel = review.state.parcels.find((p) => p.id === op.data.parcelId || p.id === Number(parts[5]));
            let server: unknown = tr("offline_status.nova_despesa");
            if (op.method === "PATCH") server = Object.fromEntries(Object.keys(op.data).map(k => [k, (month as Record<string, unknown> | undefined)?.[k]]));
            else if (op.url === "/api/allocations") {
              const a = review.state.allocations.find((a) => a.monthId === monthId && a.parcelId === op.data.parcelId);
              server = { mode: a?.mode, value: a?.value };
            } else if (op.url.includes("/distribution")) {
              const a = review.state.allocations.find((a) => a.monthId === monthId && a.parcelId === Number(parts[5]));
              server = (parts[8] === "assets" ? review.state.allocationAssets : review.state.allocationPlatforms).filter((x) => x.allocationId === a?.id && (parts[8] !== "assets" || x.platformId === Number(parts[7])));
            }
            return <section key={i} className="space-y-2 rounded-sm border border-border p-3 text-xs">
              <h3 className="font-semibold">{month?.label} {month?.year}{parcel ? ` · ${parcel.name}` : ""}</h3>
              <p className="wrap-break-word">Servidor: {JSON.stringify(server)}</p>
              <p className="wrap-break-word">Alteração local: {JSON.stringify(op.data)}</p>
            </section>;
          })}
        </div>
        <p className="text-xs text-muted-foreground">{tr("offline_status.exporta_uma_copia_antes_de_decidir_se_")}</p>
        {reviewError && <p role="alert" className="text-sm text-destructive">{reviewError}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={exportOffline}>{tr("offline_status.exportar_copia")}</Button>
          <Button variant="ghost" onClick={() => setReview(null)}>{tr("budget.cancelar")}</Button>
          <Button disabled={busy} data-testid="button-apply-conflict" onClick={async () => {
            if (!review) return; setBusy(true); setReviewError("");
            try { await applyReviewedConflict(review); setReview(null); } catch (e) { setReviewError(comoErro(e).message); }
            finally { setBusy(false); }
          }}>{busy ? tr("offline_status.a_aplicar") : tr("offline_status.aplicar_valores_locais_listados")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
export function OfflineSettings() {
  const [info, setInfo] = useState(offlineInfo);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { ask, dialog: confirmDialog } = useConfirm();
  useEffect(() => { const update = () => setInfo(offlineInfo()); window.addEventListener("sm:offline", update); return () => window.removeEventListener("sm:offline", update); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMessage(""); try { await fn(); } catch (e) { setMessage(comoErro(e).message); } finally { setBusy(false); } };
  return <section className="space-y-3 rounded-2xl border border-card-border bg-card p-4 sm:p-5" data-testid="offline-settings">
    {confirmDialog}
    <h2 className="text-base font-semibold">{tr("offline_status.aplicacao_no_telemovel_e_offline")}</h2>
    <p className="text-sm text-muted-foreground">{tr("offline_status.ativa_neste_dispositivo_para_consultar")}</p>
    <p className="text-xs text-muted-foreground">{tr("offline_status.usa_um_codigo_forte_de_pelo_menos_8_ca")}</p>
    <div className="flex flex-wrap gap-2">
      {!info.enabled ? <Button disabled={busy} onClick={() => void run(() => enableOffline(getAccessCode()))} data-testid="button-enable-offline">{busy ? tr("offline_status.a_preparar") : tr("offline_status.preparar_este_dispositivo")}</Button> : <>
        <Button disabled={busy || !info.online || info.syncing} onClick={() => void run(syncOffline)} data-testid="button-settings-sync">{tr("offline_status.sincronizar_agora")}</Button>
        <Button variant="outline" onClick={exportOffline} data-testid="button-export-offline">{tr("offline_status.exportar_copia_e_alteracoes")}</Button>
        <Button variant="ghost" disabled={busy || info.count > 0} onClick={() => void run(forgetOffline)} data-testid="button-remove-offline">{tr("offline_status.remover_copia_deste_dispositivo")}</Button>
        {info.count > 0 && <Button variant="outline" className="text-destructive" disabled={busy} data-testid="button-discard-offline"
          onClick={() => void ask(tr("offline_status.descartar_pergunta", { n: info.count }), tr("offline_status.descartar_aviso")).then((ok) => { if (ok) void run(discardPendingOffline); })}>{tr("offline_status.descartar_alteracoes")}</Button>}
      </>}
    </div>
    {info.enabled && <p className="text-xs text-muted-foreground">Dispositivo preparado. {info.count} alterações pendentes. A sincronização recusa conflitos e preserva a cópia local para revisão.</p>}
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
  </section>;
}
