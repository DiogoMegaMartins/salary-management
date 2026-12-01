import { DurableObject } from "cloudflare:workers";
import { handleAsNodeRequest } from "cloudflare:node";
import { storageContext } from "./sqlite-shim";

interface Env {
  SALARY: DurableObjectNamespace<SalaryDO>;
  ACCESS_CODE?: string;
  /** Login por conta (Cloudflare Access): ver docs/PLANO-LOGIN.md. Sem estas, vale só o código de acesso. */
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  CF_ACCESS_EMAILS?: string;
  CF_ACCESS_REQUIRED?: string;
  /** Contas com email e palavra-passe: segredo de emergência para repor a conta do dono (mínimo 16 caracteres). */
  ACCOUNT_RESET_CODE?: string;
  ASSETS: Fetcher;
  /** Opcional: bucket R2 para as cópias diárias (ver docs/CLOUDFLARE.md). Sem ele, a tarefa agendada não faz nada. */
  BACKUPS?: R2Bucket;
}

const PORT = 8080;

type Globais = { __DO_STORAGE?: DurableObjectStorage; __SALARY_READY?: Promise<void> };
const g = globalThis as Globais;

/**
 * Um único objeto (`principal`) guarda todos os dados e corre a app Express.
 *
 * A Cloudflare pode descartar o objeto e criar outro no mesmo processo, que mantém os módulos em cache. Por isso:
 * o armazenamento atual é registado em cada criação (o substituto do SQLite lê-o a cada operação) e a app Express
 * só se cria uma vez por processo, sem voltar a abrir a porta.
 */
export class SalaryDO extends DurableObject<Env> {
  private ready: Promise<void>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ready = ctx.blockConcurrencyWhile(async () => {
      g.__DO_STORAGE = ctx.storage;
      if (env.ACCESS_CODE) {
        process.env.ACCESS_CODE = env.ACCESS_CODE;
        process.env.ACCESS_CODE_FROM_SECRET = "1";
      }
      for (const k of ["CF_ACCESS_TEAM_DOMAIN", "CF_ACCESS_AUD", "CF_ACCESS_EMAILS", "CF_ACCESS_REQUIRED", "ACCOUNT_RESET_CODE"] as const) {
        if (env[k]) process.env[k] = env[k];
      }
      g.__SALARY_READY ??= (async () => {
        // importado aqui porque o servidor abre a base de dados ao carregar
        const { buildApp } = await import("../server/app");
        const { httpServer } = await buildApp();
        httpServer.listen(PORT);
      })().catch((err) => {
        g.__SALARY_READY = undefined; // deixa o pedido seguinte tentar de novo
        throw err;
      });
      await g.__SALARY_READY;
    });
  }

  /** Exportação completa em JSON (a mesma de Definições > Backups), para a cópia agendada. */
  async backupJson(): Promise<string> {
    await this.ready;
    // pedido interno: não passa pelo código nem pelo limite de tentativas (ver INTERNAL_TOKEN em server/access.ts)
    const { INTERNAL_TOKEN } = await import("../server/access");
    const headers = new Headers({ "x-sm-client": "1", "x-sm-interno": INTERNAL_TOKEN });
    const res = await storageContext.run(this.ctx.storage, () =>
      handleAsNodeRequest(PORT, new Request("http://localhost/api/export/json", { headers })),
    );
    if (!res.ok) throw new Error(`A exportação falhou (${res.status}).`);
    return res.text();
  }

  async fetch(request: Request): Promise<Response> {
    await this.ready;
    // O Express usa o IP do cliente para limitar tentativas. A Cloudflare dá-o em cf-connecting-ip
    // (não falsificável); sem isto todos os visitantes partilhavam o mesmo IP e o mesmo limite.
    const headers = new Headers(request.headers);
    const ip = request.headers.get("cf-connecting-ip");
    if (ip) headers.set("x-forwarded-for", ip);
    else headers.delete("x-forwarded-for");
    return storageContext.run(this.ctx.storage, () => handleAsNodeRequest(PORT, new Request(request, { headers })));
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await env.SALARY.getByName("principal").fetch(request);
    } catch (err) {
      // Sem isto a Cloudflare responde só "error code: 1101". O motivo vai para os registos; o visitante não o vê.
      console.error("O Worker falhou:", err instanceof Error ? `${err.name}: ${err.message}\n${err.stack ?? ""}` : String(err));
      return Response.json({ message: "O servidor falhou ao responder." }, { status: 500 });
    }
  },
  /** Cópia diária para o R2, se o bucket BACKUPS estiver ligado. Guarda as últimas 14. */
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    if (!env.BACKUPS) return;
    const json = await env.SALARY.getByName("principal").backupJson();
    const dia = new Date().toISOString().slice(0, 10);
    await env.BACKUPS.put(`backups/${dia}.json`, json, { httpMetadata: { contentType: "application/json" } });
    const lista = await env.BACKUPS.list({ prefix: "backups/" });
    const antigos = lista.objects.map((o) => o.key).sort().slice(0, -14);
    if (antigos.length) await env.BACKUPS.delete(antigos);
  },
} satisfies ExportedHandler<Env>;
