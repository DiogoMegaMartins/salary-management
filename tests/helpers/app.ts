// Arranca a app real (`buildApp()`: middlewares, rotas, língua, log e handler de erros) numa porta livre.
// Import dinâmico: o teste define DATA_DIR/DB_PATH antes de chamar isto.
export async function startTestApp() {
  const { buildApp } = await import("../../server/app");
  const { app, httpServer: server } = await buildApp();
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const close = () => new Promise<void>((r) => server.close(() => r()));
  return { app, server, base, close };
}
