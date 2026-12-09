import { expect, test } from "@playwright/test";
import { cabecalhosApi, clicar, entrar } from "./helpers";

test("histórico: filtro por tipo e páginas de 10 em 10", async ({ page, request }) => {
  const criados: number[] = [];
  try {
    await entrar(page);
    const estado = await (await request.get("/api/state", { headers: cabecalhosApi() })).json();
    const mes = estado.months.find((m: any) => m.status !== "fechado");
    const parcela = estado.parcels.find((p: any) => !p.archived);
    for (let i = 0; i < 12; i++) {
      const r = await request.post("/api/transactions", {
        headers: cabecalhosApi(),
        data: { monthId: mes.id, date: `${mes.year}-${String(mes.month).padStart(2, "0")}-15`, type: "expense", value: 1 + i, parcelId: parcela.id, category: "", note: `histórico e2e ${i}` },
      });
      expect(r.ok()).toBe(true);
      criados.push((await r.json()).id);
    }
    await page.goto("/#/dados");
    await page.reload();
    await clicar(page.getByTestId("settings-tab-historico"));
    await clicar(page.getByTestId("button-history"));
    await expect(page.getByTestId("history-list").locator("li")).toHaveCount(10);
    await expect(page.getByTestId("history-range")).toContainText(/^1–10 de \d+/);
    await expect(page.getByTestId("history-prev")).toBeDisabled();
    await clicar(page.getByTestId("history-next"));
    await expect(page.getByTestId("history-range")).toContainText(/^11–/);
    await expect(page.getByTestId("history-prev")).toBeEnabled();
    // o filtro por tipo volta à primeira página e só mostra esse tipo
    await clicar(page.getByTestId("history-filter-movimento"));
    await expect(page.getByTestId("history-range")).toContainText(/^1–10 de \d+/);
    await expect(page.getByTestId("history-list")).not.toContainText("parcela ·");
    await clicar(page.getByTestId("history-filter-todos"));
    await expect(page.getByTestId("history-filter-todos")).toHaveAttribute("aria-pressed", "true");
  } finally {
    for (const id of criados) await request.delete(`/api/transactions/${id}`, { headers: cabecalhosApi() });
  }
});
