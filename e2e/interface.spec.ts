import { expect, test } from "@playwright/test";
import { clicar, entrar } from "./helpers";

test.describe("Interface: erros visíveis, confirmações e teclado", () => {
  test("se o estado não carregar, aparece o erro com 'Tentar de novo'", async ({ page }) => {
    await entrar(page);
    await page.route("**/api/state", (r) => r.abort());
    await page.reload();
    await expect(page.getByTestId("state-error")).toBeVisible();
    await page.unroute("**/api/state");
    await clicar(page.getByTestId("button-retry-state"));
    await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
    await expect(page.getByTestId("state-error")).toHaveCount(0);
  });

  test("fechar o editor de mês com alterações pede confirmação", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/meses");
    await page.getByTestId("button-new-month").click();
    await page.getByTestId("input-base").fill("1234");
    await page.keyboard.press("Escape");
    const alerta = page.getByRole("alertdialog");
    await expect(alerta).toContainText("Descartar");
    await alerta.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByTestId("month-editor")).toBeVisible(); // continua aberto, nada se perdeu
    await expect(page.getByTestId("input-base")).toHaveValue(/1234|1 234/);
    await page.getByTestId("month-editor").getByRole("button", { name: "Fechar janela" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Confirmar|Descartar/ }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("os filtros do Painel funcionam só com o teclado", async ({ page }, info) => {
    test.skip(info.project.name === "telemovel", "no telemóvel os filtros ficam numa folha própria");
    await entrar(page);
    await page.getByTestId("button-filters").focus();
    await page.keyboard.press("Enter"); // abre o painel dos filtros
    await page.getByTestId("button-filter-parcels").focus();
    await page.keyboard.press("Enter"); // abre a lista das parcelas
    await expect(page.getByRole("menuitemcheckbox").first()).toBeVisible();
    await page.keyboard.press("Tab"); // o foco passa ao primeiro item
    const atual = page.locator('[role="menuitemcheckbox"]:focus');
    await expect(atual).toHaveCount(1);
    const primeiro = await atual.textContent();
    await page.keyboard.press("Tab");
    await expect(atual).not.toHaveText(primeiro ?? ""); // só carrega em Espaço depois de o foco ter mudado
    const semMarca = page.locator('[role="menuitemcheckbox"][aria-checked="false"]');
    await expect(semMarca).toHaveCount(0); // ao início, tudo à vista
    await page.keyboard.press("Space"); // mostra só este: os outros ficam de parte
    await expect(page.locator('[role="menuitemcheckbox"]:focus')).toHaveAttribute("aria-checked", "true");
    await expect(semMarca.first()).toBeVisible();
    await page.keyboard.press("Space"); // repõe: volta a mostrar tudo
    await expect(semMarca).toHaveCount(0);
  });

  test("cabeçalho: os ícones de ver valores e de modo ficam alinhados à direita da página", async ({ page }) => {
    await entrar(page);
    for (const rota of ["/#/meses", "/#/ajuda"]) {
      await page.goto(rota);
      const icones = page.getByTestId("header-icons").filter({ visible: true }).first();
      await expect(icones).toBeVisible();
      const vp = page.viewportSize()!;
      // a caixa pode estar a ser redesenhada neste instante: repete até estar estável
      await expect.poll(async () => { const c = await icones.boundingBox(); return c ? vp.width - (c.x + c.width) : 9999; }, { message: `ícones colados à direita em ${rota}` }).toBeLessThan(40);
    }
  });
});
