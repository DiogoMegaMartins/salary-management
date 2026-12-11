import { DurableObject } from "cloudflare:workers";
import { tr } from "@shared/i18n/core";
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

type Tipo = "principal" | "pessoa";

/**
 * O objeto `principal` guarda as contas e as sessões e os dados do dono; cada outra pessoa tem o seu objeto (`u<id>`),
 * com a sua base de dados, que mais nenhuma conta alcança. Todos correm a mesma app Express.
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
      process.env.SM_WORKER = "1"; // antes de carregar o servidor: cada objeto prepara a sua base (ver `preparar`)
      // No Worker há sempre um proxy à frente (a Cloudflare): o `fetch` abaixo escreve em `x-forwarded-for` o IP
      // real (`cf-connecting-ip`) e apaga qualquer valor enviado pelo cliente. Sem isto o limite de tentativas
      // veria todos os pedidos como o mesmo endereço interno.
      process.env.TRUST_PROXY ??= "1";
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

  private preparado = new Set<Tipo>();

  /** Cria o esquema (e, no principal, as tabelas das contas) no armazenamento DESTE objeto, uma vez. */
  private async preparar(tipo: Tipo): Promise<void> {
    await this.ready;
    if (this.preparado.has(tipo)) return;
    const { initDatabase } = await import("../server/db");
    const { initAccounts } = await import("../server/accounts");
    await import("../server/storage"); // regista os dados iniciais
    storageContext.run(this.ctx.storage, () => {
      initDatabase({ user: tipo === "pessoa" });
      if (tipo === "principal") initAccounts();
    });
    this.preparado.add(tipo);
  }

  /** (Só no principal.) Quem é o dono desta sessão, para o Worker saber para que objeto encaminhar o pedido. */
  async resolveSession(token: string): Promise<{ id: number; role: string } | null> {
    await this.preparar("principal");
    const { sessionAccount } = await import("../server/accounts");
    const a = storageContext.run(this.ctx.storage, () => sessionAccount(token));
    return a ? { id: a.id, role: a.role } : null;
  }

  /** (Só no principal.) Lista das contas (email, papel, estado) para a cópia diária: sem palavras-passe nem sessões. */
  async accountsJson(): Promise<string> {
    await this.preparar("principal");
    const { listAccounts } = await import("../server/accounts");
    return storageContext.run(this.ctx.storage, () => JSON.stringify({ createdAt: new Date().toISOString(), accounts: listAccounts() }, null, 1));
  }

  /** (Só no principal.) Identificadores das outras pessoas com conta ativa, para a cópia diária. */
  async otherAccounts(): Promise<number[]> {
    await this.preparar("principal");
    const { otherActiveAccounts } = await import("../server/accounts");
    return storageContext.run(this.ctx.storage, () => otherActiveAccounts());
  }

  /** Exportação completa em JSON (a mesma de Definições > Backups), para a cópia agendada. */
  async backupJson(tipo: Tipo = "principal"): Promise<string> {
    await this.preparar(tipo);
    // pedido interno: não passa pelo código nem pelo limite de tentativas (ver INTERNAL_TOKEN em server/access.ts)
    const { INTERNAL_TOKEN } = await import("../server/access");
    const headers = new Headers({ "x-sm-client": "1", "x-sm-interno": INTERNAL_TOKEN });
    const res = await storageContext.run(this.ctx.storage, () =>
      handleAsNodeRequest(PORT, new Request("http://localhost/api/export/json", { headers })),
    );
    if (!res.ok) throw new Error(tr("srv_index.a_exportacao_falhou_status", { status: res.status }));
    return res.text();
  }

  async fetch(request: Request): Promise<Response> {
    await this.preparar(request.headers.has("x-sm-conta") ? "pessoa" : "principal");
    // O Express usa o IP do cliente para limitar tentativas. A Cloudflare dá-o em cf-connecting-ip
    // (não falsificável); sem isto todos os visitantes partilhavam o mesmo IP e o mesmo limite.
    const headers = new Headers(request.headers);
    const ip = request.headers.get("cf-connecting-ip");
    if (ip) headers.set("x-forwarded-for", ip);
    else headers.delete("x-forwarded-for");
    return storageContext.run(this.ctx.storage, () => handleAsNodeRequest(PORT, new Request(request, { headers })));
  }
}

/** Rotas das contas e das sessões: ficam sempre no objeto principal, que é onde as contas estão. */
const ROTAS_DE_CONTA = /^\/api\/(auth|account|users)(\/|$)/;
const COOKIE_SESSAO = /(?:^|;\s*)sm_session=([^;]+)/;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      // o cabeçalho que indica a conta só o Worker o pode pôr: tudo o que vier de fora é apagado
      const headers = new Headers(request.headers);
      headers.delete("x-sm-conta");
      let destino = "principal";
      const sessao = COOKIE_SESSAO.exec(request.headers.get("cookie") ?? "")?.[1];
      if (sessao && !ROTAS_DE_CONTA.test(new URL(request.url).pathname)) {
        const conta = await env.SALARY.getByName("principal").resolveSession(sessao);
        if (conta && conta.role !== "owner") {
          headers.set("x-sm-conta", String(conta.id));
          destino = `u${conta.id}`;
        }
      }
      return await env.SALARY.getByName(destino).fetch(new Request(request, { headers }));
    } catch (err) {
      // Sem isto a Cloudflare responde só "error code: 1101". O motivo vai para os registos; o visitante não o vê.
      console.error("O Worker falhou:", err instanceof Error ? `${err.name}: ${err.message}\n${err.stack ?? ""}` : String(err));
      return Response.json({ message: tr("srv_index.o_servidor_falhou_ao_responder") }, { status: 500 });
    }
  },
  /** Cópia diária para o R2, se o bucket BACKUPS estiver ligado. Guarda as últimas 14. */
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    if (!env.BACKUPS) return;
    const dia = new Date().toISOString().slice(0, 10);
    const principal = env.SALARY.getByName("principal");
    // o dono guarda em `backups/`, cada pessoa na sua pasta `backups/u<id>/`
    const copiar = async (prefixo: string, json: string) => {
      await env.BACKUPS!.put(`${prefixo}${dia}.json`, json, { httpMetadata: { contentType: "application/json" } });
      const lista = await env.BACKUPS!.list({ prefix: prefixo });
      const antigos = lista.objects.map((o) => o.key).filter((k) => /^\d{4}-\d{2}-\d{2}\.json$/.test(k.slice(prefixo.length))).sort().slice(0, -14);
      if (antigos.length) await env.BACKUPS!.delete(antigos);
    };
    await copiar("backups/", await principal.backupJson("principal"));
    // quem tem conta (sem palavras-passe): permite recriar as contas se o objeto principal se perder; ver docs/BACKUP-E-RESTAURO.md
    await env.BACKUPS.put("backups/contas.json", await principal.accountsJson(), { httpMetadata: { contentType: "application/json" } });
    for (const id of await principal.otherAccounts()) {
      try {
        await copiar(`backups/u${id}/`, await env.SALARY.getByName(`u${id}`).backupJson("pessoa"));
      } catch (e) {
        console.error(`A cópia da conta u${id} falhou:`, e instanceof Error ? e.message : String(e)); // uma falha não pára as outras
      }
    }
  },
} satisfies ExportedHandler<Env>;
