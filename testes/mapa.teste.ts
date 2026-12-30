import assert from "node:assert/strict";
import { test } from "node:test";
import type { Dados } from "../compartilhado/tipos.ts";
import { MAR, MODELOS, N, RIO, abrirTerreno, acharChao, alturaEm, gerar, guardarTerreno, pincelar } from "../src/mapa/terreno.ts";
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

caso("o mapa e a posição dos lugares ficam salvos e vão na cópia", async ({ pedir }) => {
  const id = (await pedir("POST", "/livros", { titulo: "Mundo" })).corpo.id as string;
  const lugar = (await pedir("POST", `/livros/${id}/novo/lugares`, { nome: "Porto", mapa_x: 1.5, mapa_y: -2.25 })).corpo.id as string;
  const mundo = guardarTerreno(gerar("litoral", 3));
  assert.equal((await pedir("PATCH", `/livros/${id}`, { mundo })).status, 200);
  assert.equal((await pedir("PATCH", `/itens/lugares/${lugar}`, { mapa_tipo: "vila" })).status, 200);
  for (const ruim of ["3", 99, true]) assert.equal((await pedir("PATCH", `/itens/lugares/${lugar}`, { mapa_x: ruim })).status, 400);
  const conferir = (d: Dados) => {
    assert.equal(d.livro.mundo, mundo);
    assert.deepEqual(d.lugares.map((l) => [l.nome, l.mapa_x, l.mapa_y, l.mapa_tipo]), [["Porto", 1.5, -2.25, "vila"]]);
  };
  conferir((await pedir("GET", `/livros/${id}`)).corpo as Dados);
  const pacote = (await pedir("GET", `/livros/${id}/copia`)).corpo;
  const outro = (await pedir("POST", "/copias/arquivo", pacote)).corpo.id as string;
  conferir((await pedir("GET", `/livros/${outro}`)).corpo as Dados);
});
