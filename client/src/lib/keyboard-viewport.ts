/**
 * No telemóvel (sobretudo no iPhone) o teclado tapa a parte de baixo da página sem a encolher.
 * Guarda-se a zona visível em variáveis CSS e, com o teclado aberto, leva-se o campo escolhido para lá.
 */
export function installKeyboardViewport() {
  const root = document.documentElement;
  const vv = window.visualViewport;
  let altura = 0;
  const update = () => {
    const height = vv?.height ?? window.innerHeight;
    // com zoom a zona visível também encolhe, e isso não é o teclado
    const teclado = !!vv && vv.scale < 1.05 && window.innerHeight - vv.height > 150;
    root.style.setProperty("--visual-height", `${height}px`);
    root.style.setProperty("--visual-top", `${vv?.offsetTop ?? 0}px`);
    root.toggleAttribute("data-keyboard", teclado);
    if (teclado && height !== altura) mostrar();
    altura = height;
  };
  const mostrar = () => {
    requestAnimationFrame(() => {
      const campo = document.activeElement;
      if (campo?.matches("input, textarea") && campo.closest("[data-ui='dialog']")) campo.scrollIntoView({ block: "nearest" });
    });
  };
  update();
  vv?.addEventListener("resize", update);
  vv?.addEventListener("scroll", update);
  // passar de um campo para outro com o teclado já aberto
  document.addEventListener("focusin", () => { if (root.hasAttribute("data-keyboard")) mostrar(); });
}
