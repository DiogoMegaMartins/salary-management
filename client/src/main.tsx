import { createRoot } from "react-dom/client";
import App from "./App";
import "./fonts.css";
import "./index.css";
import { installLanguageHeader } from "@/lib/language-header";
import { garantirDicionario } from "@/i18n/carregar";
import { lerCache } from "@/i18n";
import "react-grid-layout/css/styles.css";
installLanguageHeader();
const updateViewport = () => {
  document.documentElement.style.setProperty("--visual-height", `${window.visualViewport?.height ?? window.innerHeight}px`);
};
updateViewport();
window.visualViewport?.addEventListener("resize", updateViewport);

if (!window.location.hash) {
  window.location.hash = "#/";
}

// o inglês descarrega-se à parte: espera-se por ele antes de desenhar, para não piscar em português
void garantirDicionario(lerCache())
  .catch(() => { /* sem rede: a app abre com o que tiver */ })
  .then(() => createRoot(document.getElementById("root")!).render(<App />));
