import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { clicar, entrar } from "./helpers";

async function abrir(page: Page) {
  await page.goto("/#/dados");
  await clicar(page.getByTestId("settings-tab-relatorios"));
  await expect(page.getByTestId("reports")).toBeVisible();
}

async function exportar(page: Page) {
  const [descarga] = await Promise.all([page.waitForEvent("download"), clicar(page.getByTestId("report-export"))]);
  return { nome: descarga.suggestedFilename(), bytes: await readFile(await descarga.path()) };
}

test.describe("Relatórios nas Definições", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page);
  });

  test("três passos e exportar em PDF, Excel e CSV", async ({ page }) => {
    await abrir(page);
    await clicar(page.getByTestId("report-type-anual"));
    await clicar(page.getByTestId("report-next"));
    await clicar(page.getByTestId("report-next"));

    let f = await exportar(page);
    expect(f.nome).toMatch(/^relatorio-anual-\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(f.bytes.subarray(0, 8).toString("latin1")).toBe("%PDF-1.4");

    await clicar(page.getByTestId("report-format-xlsx"));
    f = await exportar(page);
    expect(f.nome).toMatch(/\.xlsx$/);
    expect(f.bytes.subarray(0, 2).toString("latin1")).toBe("PK");

    await clicar(page.getByTestId("report-format-csv"));
    f = await exportar(page);
    expect(f.bytes.toString("utf8")).toContain("Indicadores principais");
  });

  test("sem partes escolhidas não exporta", async ({ page }) => {
    await abrir(page);
    await clicar(page.getByTestId("report-type-metas"));
    await clicar(page.getByTestId("report-next"));
    await clicar(page.getByTestId("report-part-parc"));
    await clicar(page.getByTestId("report-part-cart"));
    await clicar(page.getByTestId("report-next"));
    await expect(page.getByTestId("report-export")).toBeDisabled();
  });

  test("o Início e o Orçamento já não têm o botão, nem a Ajuda exporta", async ({ page }) => {
    for (const rota of ["/#/", "/#/orcamento", "/#/ajuda"]) {
      await page.goto(rota);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("button", { name: /^(Relatório|Exportar|Imprimir)$/ })).toHaveCount(0);
    }
  });
});
