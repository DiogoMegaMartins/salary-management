import { expect, test } from "@playwright/test";
import { clicar, entrar } from "./helpers";

test.describe("Ajuda: entrada com tarefas, temas e artigos", () => {
  test("abre na entrada, mostra os passos da tarefa escolhida e liga ao artigo", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/ajuda");
    await expect(page.getByTestId("help-home")).toBeVisible();
    await clicar(page.getByTestId("help-task-dividir"));
    await expect(page.getByTestId("help-task-steps")).toContainText("Plano do mês");
    await clicar(page.getByTestId("help-task-backup"));
    await expect(page.getByTestId("help-task-steps")).toContainText("Exportar JSON");
    await expect(page.getByTestId("help-task-where")).toContainText("Backups e importação");
    await expect(page.getByTestId("help-task-tip")).toBeVisible();
    await clicar(page.getByTestId("help-task-more"));
    await expect(page).toHaveURL(/#\/ajuda\/dados-e-backups$/);
    await expect(page.getByRole("heading", { level: 2 })).toContainText("Os teus dados");
    await clicar(page.getByTestId("button-help-back"));
    await expect(page.getByTestId("help-home")).toBeVisible();
  });

  test("o menu leva a cada ponto e as perguntas frequentes abrem", async ({ page }, info) => {
    await entrar(page);
    await page.goto("/#/ajuda");
    const menu = info.project.name === "telemovel" ? page.getByTestId("help-menu").getByRole("button") : page.getByTestId("help-side").locator('[data-testid^="side-menu-"]');
    await expect(menu).toHaveCount(info.project.name === "telemovel" ? 7 : 8); // no telemóvel não há «Referência»
    // perguntas rápidas: uma de cada vez, com o caminho na app e o botão para o artigo
    await page.getByTestId("faq-q-0").click();
    await expect(page.getByTestId("faq-a-0")).toContainText("Foi gasto ou alocado mais");
    await expect(page.getByTestId("faq-a-0")).toContainText("Plano do mês");
    await page.getByTestId("faq-q-3").click();
    await expect(page.getByTestId("faq-a-3")).toContainText("Fechar mês");
    await expect(page.getByTestId("faq-a-0")).toHaveCount(0);
  });

  test("sem notas de versão, linha da versão nem cartão do assistente", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/ajuda");
    await expect(page.getByTestId("help-faq")).toBeVisible();
    for (const id of ["help-news", "help-assistant", "app-info"]) await expect(page.getByTestId(id)).toHaveCount(0);
    await expect(page.getByText(/Notas de versão/)).toHaveCount(0);
    await expect(page.getByTestId("assistant-fab")).toBeVisible(); // o botão flutuante fica
  });

  test("o índice à esquerda leva aos artigos e mostra onde estás", async ({ page }, info) => {
    test.skip(info.project.name === "telemovel", "o índice fixo só existe em ecrãs largos");
    await entrar(page);
    await page.goto("/#/ajuda");
    await clicar(page.getByTestId("side-menu-fecho-e-planeamento"));
    await expect(page).toHaveURL(/#\/ajuda\/fecho-e-planeamento$/);
    await expect(page.getByTestId("side-menu-fecho-e-planeamento")).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("help-toc")).toBeVisible();
    await clicar(page.getByTestId("side-help-home"));
    await expect(page).toHaveURL(/#\/ajuda$/);
  });

  test("um artigo é feito de tópicos que se abrem e fecham", async ({ page }, info) => {
    test.skip(info.project.name === "telemovel", "no telemóvel não há o artigo «Referência»");
    await entrar(page);
    await page.goto("/#/ajuda/formulas-e-calculos");
    const topicos = page.getByTestId("help-topic");
    await expect(topicos.first()).toBeVisible();
    expect(await topicos.count()).toBeGreaterThan(1);
    await expect(topicos.first()).toHaveAttribute("open", "");
    await expect(topicos.nth(1)).not.toHaveAttribute("open", "");
    await clicar(topicos.nth(1).locator("summary"));
    await expect(topicos.nth(1)).toHaveAttribute("open", "");
    await clicar(topicos.first().locator("summary"));
    await expect(topicos.first()).not.toHaveAttribute("open", "");
  });

  test("a pesquisa mostra resultados e um artigo não tem Anterior nem Seguinte", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/ajuda");
    await page.getByTestId("input-help-search").fill("backup");
    await expect(page.getByTestId("help-results")).toBeVisible();
    await expect(page.getByTestId("link-help-dados-e-backups")).toBeVisible();
    await page.getByTestId("input-help-search").fill("zzzz-nao-existe");
    await expect(page.getByTestId("help-results")).toContainText("Sem resultados");
    await page.goto("/#/ajuda/parcelas-e-metas");
    await expect(page.getByTestId("help-content")).toBeVisible();
    await expect(page.getByTestId("button-help-prev")).toHaveCount(0);
    await expect(page.getByTestId("button-help-next")).toHaveCount(0);
  });

  test("as ligações antigas para um artigo continuam a funcionar", async ({ page }, info) => {
    test.skip(info.project.name === "telemovel", "no telemóvel não há o artigo «Referência»");
    await entrar(page);
    await page.goto("/#/ajuda/formulas-e-calculos");
    await expect(page.getByTestId("help-content")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2 })).toHaveText("Referência");
  });
});

test("a Ajuda só descarrega os artigos do idioma em uso", async ({ page }) => {
  const pedidos: string[] = [];
  page.on("request", (r) => { const m = /\/assets\/(help-content(?:-en)?)-[\w-]+\.js/.exec(r.url()); if (m) pedidos.push(m[1]); });
  await entrar(page);
  await page.goto("/#/ajuda");
  await expect(page.getByTestId("help-home")).toBeVisible();
  expect(pedidos).toEqual(["help-content"]);
});
