import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import type { Dados, VersaoDoMapa } from "../compartilhado/tipos.ts";
import { MAR, MODELOS, N, RIO, abrirTerreno, acharChao, alturaEm, gerar, guardarTerreno, pincelar } from "../compartilhado/terreno.ts";
import type { Modelo } from "../compartilhado/terreno.ts";
import { sql } from "../servidor/banco.ts";
import { Copias } from "../servidor/copias.ts";
import { abrirSqlite } from "../servidor/sqlite.ts";
import { TIPOS, construir } from "../src/mapa/construcoes.ts";
import type { Pedir } from "./apoio.ts";
import { caso } from "./apoio.ts";

test("todo mundo pronto tem terra, praia e mar em volta", () => {
  for (const [modelo] of MODELOS) for (const semente of [1, 77, 4321]) {
    const t = gerar(modelo, semente), terra = t.altura.filter((h) => h > MAR).length / (N * N);
    if (modelo === "mar") assert.equal(terra, 0);
    else assert.ok(terra > 0.08 && terra < 0.95, `${modelo} ${semente}: ${terra}`);
    for (let i = 0; i < N; i++) for (const k of [i, i * N, i * N + N - 1, (N - 1) * N + i]) assert.ok(t.altura[k] <= MAR);
  }
});

test("o mapa guardado volta igual e um mapa estragado não derruba a tela", () => {
  const t = gerar("ilha", 9), volta = abrirTerreno(guardarTerreno(t))!;
  assert.deepEqual(volta.altura, t.altura);
  assert.deepEqual(volta.tinta, t.tinta);
  for (const ruim of ["", "{}", "abc", '{"a":"AA","t":"AA"}']) assert.equal(abrirTerreno(ruim), null);
});

test("erguer cria terra, afundar devolve o mar e pintura some debaixo da água", () => {
  const t = gerar("mar", 1);
  for (let i = 0; i < 60; i++) pincelar(t, "erguer", 0, 0, 2);
  assert.ok(alturaEm(t, 0, 0) > 0.5);
  pincelar(t, "rio", 0, 0, 1);
  assert.ok(t.tinta.includes(RIO));
  for (let i = 0; i < 120; i++) pincelar(t, "afundar", 0, 0, 3);
  assert.ok(alturaEm(t, 0, 0) < 0);
  assert.ok(!t.tinta.includes(RIO));
});

test("os lugares são colocados em terra firme", () => {
  for (const modelo of ["ilha", "litoral", "continente", "vale"] as const) {
    const t = gerar(modelo, 5), postos: [number, number][] = [];
    for (let i = 0; i < 6; i++) postos.push(acharChao(t, postos, undefined, i + 1));
    for (const [x, z] of postos) assert.ok(alturaEm(t, x, z) > 0, modelo);
  }
});

test("quem caminha não atravessa casa, torre nem árvore, e sempre consegue sair", () => {
  const t = gerar("continente", 12), corpo = 0.05;
  for (const [tipo] of TIPOS) {
    const { solidos } = construir(t, [{ x: 0, z: 0, tipo, semente: 9 }]);
    for (let volta = 0; volta < 24; volta++) {
      const a = (volta / 24) * Math.PI * 2;
      let x = Math.sin(a) * 2.4, z = Math.cos(a) * 2.4;
      for (let i = 0; i < 400; i++) {
        const [nx, nz] = solidos.afastar(x - Math.sin(a) * 0.02, z - Math.cos(a) * 0.02, corpo);
        if (!solidos.livre(nx, nz, corpo * 0.9)) continue;
        assert.ok(Math.hypot(nx - x, nz - z) < 0.9, tipo);
        x = nx; z = nz;
      }
      if (tipo !== "nome") assert.ok(solidos.livre(x, z, corpo * 0.9), tipo);
    }
    if (["casa", "castelo", "farol", "cidade"].includes(tipo)) assert.equal(solidos.livre(0, 0, corpo), false, tipo);
  }
});

test("pintar em um canto não mexe nas árvores do outro", () => {
  const t = gerar("ilha", 21), antes = construir(t, []).pecas.slice(0, 1200);
  for (let i = 0; i < 4; i++) pincelar(t, "floresta", 0, 7, 1.2);
  assert.deepEqual(construir(t, []).pecas.slice(0, 1200), antes);
});

async function comMapa(pedir: Pedir) {
  const id = (await pedir("POST", "/livros", { titulo: "Mundo" })).corpo.id as string;
  const guardar = async (modelo: Modelo, semente: number, extra: object = {}, onde = "mundo") => (await pedir("PUT", `/livros/${id}/mapas/${onde}`, { dados: guardarTerreno(gerar(modelo, semente)), ...extra })).corpo as { revisao: number; conflito: boolean };
  const ler = async (onde = "mundo", livro = id) => (await pedir("GET", `/livros/${livro}/mapas/${onde}`)).corpo as { dados: string; revisao: number };
  const versoes = async (onde = "mundo", livro = id) => (await pedir("GET", `/livros/${livro}/mapas/${onde}/versoes`)).corpo as VersaoDoMapa[];
  return { id, guardar, ler, versoes };
}
const ilha = (semente: number) => guardarTerreno(gerar("ilha", semente));

caso("trocar de mundo guarda o anterior, e mexer duas vezes seguidas não enche de versões", async ({ pedir }) => {
  const { guardar, ler, versoes } = await comMapa(pedir);
  assert.deepEqual(await ler(), { dados: "", revisao: 0 });
  assert.deepEqual(await versoes(), []);
  assert.deepEqual(await guardar("ilha", 1, { base: 0 }), { revisao: 1, conflito: false });
  await guardar("ilha", 2, { base: 1 });
  await guardar("ilha", 3, { base: 2 });
  assert.deepEqual((await versoes()).map((v) => v.dados), [ilha(1)]);
  assert.deepEqual(await guardar("vale", 4, { base: 3, guardar: true }), { revisao: 4, conflito: false });
  assert.deepEqual((await versoes()).map((v) => v.dados), [ilha(3), ilha(1)]);
  assert.equal((await ler()).revisao, 4);
});

caso("duas janelas não apagam o mapa uma da outra", async ({ pedir }) => {
  const { guardar, versoes } = await comMapa(pedir);
  await guardar("ilha", 1, { base: 0 });
  await guardar("ilha", 2, { base: 1 });
  assert.deepEqual(await guardar("ilha", 3, { base: 1 }), { revisao: 3, conflito: true });
  assert.ok((await versoes()).some((v) => v.dados === ilha(2)));
});

caso("ficam só as quinze versões mais novas, e mapa estragado é recusado", async ({ pedir }) => {
  const { id, guardar, versoes } = await comMapa(pedir);
  for (let i = 1; i <= 19; i++) await guardar("ilha", i, { base: i - 1, guardar: true });
  const todas = await versoes();
  assert.equal(todas.length, 15);
  assert.equal(todas[0].dados, ilha(18));
  for (const dados of ["", "{}", 5, "x".repeat(200_000)]) assert.equal((await pedir("PUT", `/livros/${id}/mapas/mundo`, { dados })).status, 400);
  assert.equal((await pedir("GET", `/livros/${id}/mapas/nao-existe`)).status, 404);
  assert.equal((await pedir("GET", "/livros/nao-existe/mapas/mundo")).status, 404);
});

caso("mapas, versões e posições vão na cópia de segurança", async ({ pedir }) => {
  const { id, guardar, ler, versoes } = await comMapa(pedir);
  const vila = (await pedir("POST", `/livros/${id}/novo/lugares`, { nome: "Vila", mapa_x: 1.5, mapa_y: -2.25, mapa_tipo: "vila" })).corpo.id as string;
  await pedir("POST", `/livros/${id}/novo/lugares`, { nome: "Forja", mapa_x: 3, mapa_y: 4, no_mapa_id: vila });
  for (const ruim of ["3", 99, true]) assert.equal((await pedir("PATCH", `/itens/lugares/${vila}`, { mapa_x: ruim })).status, 400);
  await guardar("ilha", 1, { base: 0 });
  await guardar("ilha", 2, { base: 1, guardar: true });
  await guardar("vale", 7, { base: 0 }, vila);
  const outro = (await pedir("POST", "/copias/arquivo", (await pedir("GET", `/livros/${id}/copia`)).corpo)).corpo.id as string;
  const d = (await pedir("GET", `/livros/${outro}`)).corpo as Dados;
  const novaVila = d.lugares.find((l) => l.nome === "Vila")!;
  assert.deepEqual(d.lugares.map((l) => [l.nome, l.mapa_x, l.mapa_y, l.mapa_tipo, l.no_mapa_id]), [["Vila", 1.5, -2.25, "vila", null], ["Forja", 3, 4, "", novaVila.id]]);
  assert.equal(d.mapas.length, 2);
  assert.equal((await ler("mundo", outro)).dados, ilha(2));
  assert.deepEqual((await versoes("mundo", outro)).map((v) => v.dados), [ilha(1)]);
  assert.equal((await ler(novaVila.id, outro)).dados, guardarTerreno(gerar("vale", 7)));
});

caso("apagar um lugar com mapa solta quem estava dentro, sem apagar ninguém", async ({ pedir }) => {
  const { id, guardar } = await comMapa(pedir);
  const vila = (await pedir("POST", `/livros/${id}/novo/lugares`, { nome: "Vila" })).corpo.id as string;
  await pedir("POST", `/livros/${id}/novo/lugares`, { nome: "Forja", mapa_x: 3, mapa_y: 4, no_mapa_id: vila });
  await guardar("ilha", 1, { base: 0 }, vila);
  assert.equal((await pedir("DELETE", `/itens/lugares/${vila}`)).status, 200);
  const d = (await pedir("GET", `/livros/${id}`)).corpo as Dados;
  assert.deepEqual(d.lugares.map((l) => [l.nome, l.mapa_x, l.no_mapa_id]), [["Forja", null, null]]);
  assert.deepEqual(d.mapas, []);
});

caso("cópia feita quando o mapa morava no livro continua abrindo", async ({ pedir }) => {
  const { id, ler } = await comMapa(pedir);
  const pacote = (await pedir("GET", `/livros/${id}/copia`)).corpo;
  pacote.livro.mundo = ilha(5);
  delete pacote.tabelas.mapas;
  delete pacote.tabelas.mapa_versoes;
  const outro = (await pedir("POST", "/copias/arquivo", pacote)).corpo.id as string;
  assert.equal((await ler("mundo", outro)).dados, ilha(5));
});

test("banco antigo recebe o mapa na tabela nova, e a cópia de um dia antigo ainda restaura", async () => {
  const pasta = mkdtempSync(".temp/antigo-");
  const velho = (arquivo: string, ate: number) => {
    const db = new DatabaseSync(arquivo);
    for (const m of readdirSync("migrations").sort().slice(0, ate)) db.exec(readFileSync(join("migrations", m), "utf8"));
    db.exec(`PRAGMA user_version = ${ate}`);
    db.prepare("INSERT INTO livros (id, titulo, criado_em, atualizado_em) VALUES ('livro', 'Antigo', '2026-01-01', '2026-01-01')").run();
    db.prepare("INSERT INTO lugares (id, livro_id, nome, ordem) VALUES ('casa', 'livro', 'Casa', 1)").run();
    return db;
  };
  const quatro = velho(join(pasta, "lunar.db"), 4);
  quatro.prepare("UPDATE livros SET mundo = ?").run(ilha(8));
  quatro.close();
  mkdirSync(join(pasta, "copias"), { recursive: true });
  for (const [dia, ate] of [["2026-01-01", 1], ["2026-01-02", 3], ["2026-01-03", 4]] as const) velho(join(pasta, "copias", `${dia}.db`), ate).close();
  const db = abrirSqlite(join(pasta, "lunar.db"));
  try {
    assert.deepEqual((await db.consultar([sql("SELECT livro_id, lugar_id, dados, revisao FROM mapas")]))[0], [{ livro_id: "livro", lugar_id: null, dados: ilha(8), revisao: 1 }]);
    const copias = new Copias(db, pasta);
    for (const dia of ["2026-01-01", "2026-01-02", "2026-01-03"]) {
      const novo = await copias.restaurarDoDia(`${dia}.db`, "livro");
      assert.equal((await db.consultar([sql("SELECT nome FROM lugares WHERE livro_id = ?", novo)]))[0][0].nome, "Casa", dia);
    }
  } finally {
    db.fechar();
    rmSync(pasta, { recursive: true, force: true });
  }
});
