import assert from "node:assert/strict";
import { test } from "node:test";
import { mapaTinta } from "../compartilhado/mapaTinta.ts";
import { definirLivro } from "../compartilhado/pdf.ts";
import { ESTRADA, FLORESTA, MODELOS, acharChao, gerar, pincelar } from "../compartilhado/terreno.ts";
import type { Dados } from "../compartilhado/tipos.ts";
import { TIPOS } from "../src/mapa/construcoes.ts";
import { documentoLongo, gerar as gerarPDF } from "./apoio-pdf.ts";
import { caso } from "./apoio.ts";

const ilha = gerar("ilha", 77);
const lugares = TIPOS.map(([tipo], i) => { const [x, z] = acharChao(ilha, [], undefined, i + 1); return { nome: `Órfãos de São João ${i}`, x, z, tipo }; });
const paginas = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g) ?? []).length;
const livro = { titulo: "O farol", autor: "Prova", dedicatoria: "Para quem lembra.", sinopse: "", sobreAutor: "", capa: null, tituloNaCapa: true, desenho: "farol", cor: "lilas", capitulos: [{ numero: 1, titulo: "Um", documento: documentoLongo(3) }] };

test("todo mundo vira um desenho inteiro, sem número quebrado e sempre igual", () => {
  for (const [modelo] of MODELOS) for (const semente of [1, 77, 4321]) {
    const t = gerar(modelo, semente), svg = mapaTinta(t, lugares, "O farol de Pedramar");
    assert.ok(!/NaN|undefined|Infinity|d=""/.test(svg), `${modelo} ${semente}`);
    assert.equal(svg, mapaTinta(t, lugares, "O farol de Pedramar"));
    assert.ok(svg.length < 400_000, `${modelo} ${semente}: ${svg.length}`);
    for (const l of lugares) assert.ok(svg.includes(l.nome), l.nome);
  }
});

test("rios, estradas e florestas aparecem no desenho", () => {
  const t = gerar("mar", 1), traco = () => mapaTinta(t, [], "x").length;
  for (let i = 0; i < 90; i++) pincelar(t, "erguer", 0, 0, 5);
  const limpo = traco();
  for (let x = -2; x <= 2; x += 0.1) pincelar(t, "estrada", x, 0, 0.35);
  assert.ok(t.tinta.includes(ESTRADA) && traco() > limpo);
  const comEstrada = traco();
  pincelar(t, "floresta", 0, 1.6, 1.2);
  assert.ok(t.tinta.includes(FLORESTA) && traco() > comEstrada);
});

test("nome de lugar e título não viram código nem estouram a página", () => {
  const svg = mapaTinta(ilha, [{ nome: `<img src=x onerror="alert(1)">`, x: 0, z: 0, tipo: "vila" }, { nome: "  ", x: 1, z: 1, tipo: "casa" }, { nome: "Reino do Norte Muito Distante e Frio Demais", x: 2, z: 2, tipo: "nome" }], "A longa & tortuosa história de uma família que esqueceu o próprio nome \u0001 ".repeat(3));
  assert.ok(!svg.includes("<img") && !svg.includes("\u0001") && svg.includes("&#38;"));
  assert.ok(svg.includes("Reino do Norte Muito Distante…"));
  const titulo = [...svg.matchAll(/font-weight="bold"[^>]*>([^<]*)</g)].map((m) => m[1]);
  assert.ok(titulo.length <= 3 && titulo.every((l) => l.length <= 40), titulo.join(" | "));
});

test("o mapa ganha uma página no livro, e sem ele o livro continua igual", async () => {
  const sem = paginas(await gerarPDF(definirLivro(livro)));
  const com = await gerarPDF(definirLivro({ ...livro, mapa: mapaTinta(ilha, lugares, "O farol") }));
  assert.equal(paginas(com), sem + 1);
  assert.equal(paginas(await gerarPDF(definirLivro({ ...livro, dedicatoria: "", mapa: mapaTinta(gerar("mar", 1), [], "Só o mar") }))), sem);
  const rodape = definirLivro({ ...livro, mapa: "<svg/>" }).footer as (p: number, t: number) => { text: string };
  assert.deepEqual([4, 5].map((p) => rodape(p, 20).text), ["", "5"]);
});

caso("a escolha do mapa no livro fica salva e vai na cópia", async ({ pedir }) => {
  const id = (await pedir("POST", "/livros", { titulo: "Com mapa" })).corpo.id as string;
  const ler = async (l = id) => ((await pedir("GET", `/livros/${l}`)).corpo as Dados).livro.mapa_no_livro;
  assert.equal(await ler(), 1);
  assert.equal((await pedir("PATCH", `/livros/${id}`, { mapa_no_livro: 0 })).status, 200);
  assert.equal(await ler(), 0);
  const outro = (await pedir("POST", "/copias/arquivo", (await pedir("GET", `/livros/${id}/copia`)).corpo)).corpo.id as string;
  assert.equal(await ler(outro), 0);
});
