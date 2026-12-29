import { criarApp } from "../servidor/app.ts";
import { noBanco } from "../servidor/arquivos.ts";
import type { Online } from "../servidor/contas.ts";
import { limparContas } from "../servidor/contas.ts";
import type { BaseD1 } from "../servidor/d1.ts";
import { D1 } from "../servidor/d1.ts";
import { limparApagados } from "../servidor/livros.ts";

type Ambiente = { DB: BaseD1; ASSETS: { fetch(pedido: Request): Promise<Response> }; QUEM_CUIDA?: string; LIMITE_DE_CONTAS?: string; ROBO_CHAVE?: string; ROBO_SEGREDO?: string };

function robo(env: Ambiente): Online["robo"] {
  const { ROBO_CHAVE: chave, ROBO_SEGREDO: segredo } = env;
  if (!chave || !segredo) return null;
  return {
    chave,
    async confere(resposta, ip) {
      const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: new URLSearchParams({ secret: segredo, response: resposta, remoteip: ip }) });
      return ((await r.json()) as { success?: boolean }).success === true;
    },
  };
}

let app: ReturnType<typeof criarApp> | undefined;

export default {
  fetch(pedido: Request, env: Ambiente) {
    const endereco = new URL(pedido.url);
    if (endereco.protocol === "http:" && endereco.hostname !== "localhost" && endereco.hostname !== "127.0.0.1") {
      endereco.protocol = "https:";
      return Response.redirect(endereco.href, 301);
    }
    if (!endereco.pathname.startsWith("/api/")) return env.ASSETS.fetch(pedido);
    app ??= criarApp({ db: new D1(env.DB), arquivos: noBanco, online: { limiteDeContas: Number(env.LIMITE_DE_CONTAS ?? 50), robo: robo(env), quemCuida: env.QUEM_CUIDA } });
    return app.fetch(pedido);
  },
  async scheduled(_evento: unknown, env: Ambiente) {
    const db = new D1(env.DB);
    await limparApagados(db);
    await limparContas(db);
  },
};
