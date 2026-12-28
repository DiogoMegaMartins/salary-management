import { expect, test } from "@playwright/test";
import { entrar } from "./helpers";

/** Modelo para os meses novos: guarda-se a partir do editor e o mês novo já vem preenchido. */
test("modelo do mês: guardar, usar num mês novo e remover", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/meses");
  const fechar = async () => {
    await page.getByTestId("month-editor").getByRole("button", { name: "Fechar janela" }).click();
    // com valores por guardar pede para descartar (o botão aparece um instante depois)
    const confirmar = page.getByTestId("button-confirm-ok");
    if (await confirmar.waitFor({ state: "visible", timeout: 1500 }).then(() => true, () => false)) await confirmar.click();
    await expect(page.getByTestId("month-editor")).toHaveCount(0);
  };
  try {
    // sem modelo, o mês novo começa a zero e não há «Remover modelo»
    await page.getByTestId("button-new-month").click();
    await expect(page.getByTestId("input-base")).toHaveValue(/^(0|)$/);
    await page.getByTestId("button-template-menu").click();
    await expect(page.getByTestId("button-save-template")).toBeVisible();
    await expect(page.getByTestId("button-remove-template")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    await page.getByTestId("input-base").fill("1234,5");
    await page.getByTestId("button-template-menu").click();
    await page.getByTestId("button-save-template").click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.getByTestId("button-template-menu").click();
    await expect(page.getByTestId("button-remove-template")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await fechar();

    // com modelo, o mês novo já vem preenchido
    await page.getByTestId("button-new-month").click();
    await expect(page.getByTestId("input-base")).toHaveValue("1234,5");
    await expect(page.getByTestId("month-editor")).toContainText("Já vem preenchido com o teu modelo");
    await fechar();

    // continua depois de recarregar (está guardado no servidor)
    await page.reload();
    await page.getByTestId("button-new-month").click();
    await expect(page.getByTestId("input-base")).toHaveValue("1234,5");
    await page.getByTestId("button-template-menu").click();
    await page.getByTestId("button-remove-template").click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.getByTestId("button-template-menu").click();
    await expect(page.getByTestId("button-remove-template")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await fechar();

    await page.getByTestId("button-new-month").click();
    await expect(page.getByTestId("input-base")).toHaveValue(/^(0|)$/);
    await fechar();
  } finally {
    // não deixar o modelo para os outros testes
    await page.request.patch("/api/settings", { data: { monthTemplate: "" }, headers: { "x-sm-client": "1", "x-codigo-acesso": process.env.E2E_ACCESS_CODE ?? "codigo-de-teste-1234" } });
  }
});
