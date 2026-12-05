import { tr } from "@shared/i18n/core";
import express from 'express';
import type { Express } from 'express';
import fs from "node:fs";
import path from "node:path";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("/{*path}", (req, res) => {
    // um endereço /api/... que não existe responde 404 em JSON, e não com a página da app
    if (req.path === "/api" || req.path.startsWith("/api/")) return res.status(404).json({ message: tr("srv_static.nao_encontrado") });
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
