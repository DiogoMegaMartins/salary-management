import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

/** No pacote da interface o dicionário de inglês sai do ficheiro principal e carrega-se só quando é preciso (client/src/i18n/carregar.ts). */
const inglesAPedido = {
  name: "ingles-a-pedido",
  enforce: "pre" as const,
  resolveId(source: string, importer?: string) {
    if (source === "./en" && importer && importer.replace(/\\/g, "/").endsWith("shared/i18n/core.ts")) return path.resolve(import.meta.dirname, "client", "src", "i18n", "en-vazio.ts");
    return null;
  },
};

export default defineConfig({
  plugins: [inglesAPedido, react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  base: "./",
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    fs: {
      strict: true,
      // ficheiros dotfile, a base de dados, as cópias de segurança e os backups de importação nunca saem do servidor de desenvolvimento
      deny: ["**/.*", "**/*.db", "**/*.db-*", "**/*.sqlite*", "**/backups/**", "**/pre-import-backup-*.json"],
    },
  },
});
