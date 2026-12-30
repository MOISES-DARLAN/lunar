import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { Miniflare } from "miniflare";
import { criarApp } from "../servidor/app.ts";
import { noBanco } from "../servidor/arquivos.ts";
import type { Online } from "../servidor/contas.ts";
import { Copias } from "../servidor/copias.ts";
import type { BaseD1 } from "../servidor/d1.ts";
import { D1 } from "../servidor/d1.ts";
import { naPasta } from "../servidor/pasta.ts";
import { abrirSqlite } from "../servidor/sqlite.ts";

mkdirSync(".temp", { recursive: true });

type Tipo = "computador" | "nuvem";
const BASES = Array.from({ length: 60 }, (_, i) => `DB${i}`);
let mini: Miniflare | undefined;
let usadas = 0;
after(() => mini?.dispose());

const comandosDe = (sql: string) => sql.split(/;\s*(?:\n|$)/).map((c) => c.trim()).filter(Boolean);

const PONTE = `export default { async fetch(r, env) { const { base, lote } = await r.json(); const db = env[base]; try { return Response.json(await db.batch(lote.map((c) => db.prepare(c.sql).bind(...c.valores)))) } catch (e) { return new Response(String(e), { status: 500 }) } } }`;

type Preparado = { sql: string; valores: unknown[]; bind(...v: unknown[]): Preparado };
const preparar = (sql: string, valores: unknown[] = []): Preparado => ({ sql, valores, bind: (...v) => preparar(sql, v) });

export async function baseD1() {
  mini ??= new Miniflare({ modules: true, script: PONTE, d1Databases: BASES });
  const base = BASES[usadas++];
  const d1 = {
    prepare: preparar,
    async batch(lote: Preparado[]) {
      const r = await mini!.dispatchFetch("http://ponte/", { method: "POST", body: JSON.stringify({ base, lote: lote.map(({ sql, valores }) => ({ sql, valores })) }) });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
  } as unknown as BaseD1;
  for (const arquivo of readdirSync("migrations").sort()) await d1.batch(comandosDe(readFileSync(join("migrations", arquivo), "utf8")).map((c) => d1.prepare(c)));
  return new D1(d1);
}

export type Pedir = (metodo: string, caminho: string, corpo?: unknown, cabecalhos?: Record<string, string>) => Promise<{ status: number; corpo: any; cookie: string }>;

export async function montar(tipo: Tipo = "computador", { relogio, online }: { relogio?: () => Date; online?: Online } = {}) {
  const pasta = mkdtempSync(".temp/teste-");
  const sqlite = tipo === "computador" ? abrirSqlite(join(pasta, "lunar.db")) : null;
  const db = sqlite ?? (await baseD1());
  const app = criarApp({ db, arquivos: sqlite ? naPasta(pasta) : noBanco, copias: sqlite ? new Copias(sqlite, pasta, relogio) : undefined, online });
  const pedir: Pedir = async (metodo, caminho, corpo, cabecalhos = {}) => {
    const bruto = corpo instanceof Uint8Array;
    const r = await app.request(`http://localhost/api${caminho}`, { method: metodo, body: corpo === undefined ? undefined : bruto ? new Uint8Array(corpo) : JSON.stringify(corpo), headers: { "content-type": "application/json", ...cabecalhos } });
    return { status: r.status, corpo: (r.headers.get("content-type") ?? "").includes("json") ? await r.json() : new Uint8Array(await r.arrayBuffer()), cookie: r.headers.get("set-cookie") ?? "" };
  };
  const fim = () => {
    sqlite?.fechar();
    rmSync(pasta, { recursive: true, force: true });
  };
  return { db, sqlite, pasta, pedir, fim };
}

type Montagem = Awaited<ReturnType<typeof montar>>;

export function caso(nome: string, corpo: (m: Montagem) => Promise<void>, tipos: Tipo[] = ["computador", "nuvem"]) {
  for (const tipo of tipos) {
    test(`${nome} [${tipo}]`, async () => {
      const m = await montar(tipo);
      try {
        await corpo(m);
      } finally {
        m.fim();
      }
    });
  }
}
