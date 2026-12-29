import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { conferir, lerResposta, montarPedido } from "../compartilhado/pedidoIA.ts";
import type { Item } from "../compartilhado/pedidoIA.ts";
import { faseDaEtapa, papeisQueFaltam, preencher } from "../compartilhado/jornada.ts";
import type { Dados } from "../compartilhado/tipos.ts";
import { criarApp } from "../servidor/app.ts";
import { abrirBanco } from "../servidor/banco.ts";
import { Copias } from "../servidor/copias.ts";

mkdirSync(".temp", { recursive: true });

function montar(relogio?: () => Date) {
  const pasta = mkdtempSync(".temp/teste-");
  const db = abrirBanco(join(pasta, "lunar.db"));
  const app = criarApp({ db, pasta, copias: new Copias(db, pasta, relogio) });
  const pedir = async (metodo: string, caminho: string, corpo?: unknown, cabecalhos: Record<string, string> = {}) => {
    const r = await app.request(`http://localhost/api${caminho}`, { method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo), headers: { "content-type": "application/json", ...cabecalhos } });
    return { status: r.status, corpo: (await r.json()) as any };
  };
  const fim = () => {
    db.close();
    rmSync(pasta, { recursive: true, force: true });
  };
  return { app, db, pasta, pedir, fim };
}

async function livroPronto(pedir: ReturnType<typeof montar>["pedir"]) {
  const id = (await pedir("POST", "/livros", { titulo: "O farol" })).corpo.id as string;
  const novo = async (tabela: string, dados: unknown) => (await pedir("POST", `/livros/${id}/novo/${tabela}`, dados)).corpo.id as string;
  const ler = async () => (await pedir("GET", `/livros/${id}`)).corpo as Dados;
  return { id, novo, ler };
}

const doc = (texto: string) => JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: texto }] }] });
const JPEG = new Uint8Array(200).fill(7);
JPEG.set([0xff, 0xd8, 0xff]);

test("livro novo nasce com as doze etapas e os papéis", async () => {
  const { pedir, fim } = montar();
  const { ler } = await livroPronto(pedir);
  const d = await ler();
  assert.equal(d.etapas.length, 12);
  assert.deepEqual([1, 2, 3].map((a) => d.etapas.filter((e) => e.ato === a).length), [5, 4, 3]);
  assert.equal(d.papeis.length, 4);
  fim();
});

test("perguntas usam a ficha do herói e avisam o papel que falta", async () => {
  const { pedir, fim } = montar();
  const { novo, ler } = await livroPronto(pedir);
  let d = await ler();
  assert.equal(preencher("Por que {heroi} hesita?", d), "Por que quem vive a aventura hesita?");
  await novo("personagens", { nome: "Nara", papel_id: d.papeis[0].id });
  d = await ler();
  assert.equal(preencher("Por que {heroi} hesita?", d), "Por que Nara hesita?");
  assert.deepEqual(papeisQueFaltam(["{heroi} contra {vilao}"], d).map((p) => p.nome), ["Vilão"]);
  fim();
});

test("relação é uma só para as duas fichas e some com a ficha", async () => {
  const { pedir, fim } = montar();
  const { novo, ler } = await livroPronto(pedir);
  const [frodo, bilbo] = [await novo("personagens", { nome: "Frodo" }), await novo("personagens", { nome: "Bilbo" })];
  await novo("relacoes", { a_id: frodo, b_id: bilbo, a_e: "sobrinho", b_e: "tio" });
  assert.equal((await ler()).relacoes[0].b_e, "tio");
  assert.equal((await pedir("POST", `/livros/${(await ler()).livro.id}/novo/relacoes`, { a_id: frodo, b_id: frodo })).status, 400);
  await pedir("DELETE", `/itens/personagens/${bilbo}`);
  const d = await ler();
  assert.equal(d.relacoes.length, 0);
  assert.equal(d.personagens.length, 1);
  fim();
});

test("apagar personagem não mexe nas respostas do enredo", async () => {
  const { pedir, fim } = montar();
  const { novo, ler } = await livroPronto(pedir);
  const nara = await novo("personagens", { nome: "Nara" });
  const { etapas, perguntas } = await ler();
  await pedir("PUT", `/ligacoes/etapa_personagem/${etapas[0].id}`, { ids: [nara] });
  await pedir("PATCH", `/itens/perguntas/${perguntas[0].id}`, { resposta: "Acende o farol." });
  await pedir("DELETE", `/itens/personagens/${nara}`);
  const d = await ler();
  assert.equal(d.etapa_personagem.length, 0);
  assert.equal(d.perguntas[0].resposta, "Acende o farol.");
  fim();
});

test("lugar não entra nele mesmo, e apagar o do meio sobe os de dentro", async () => {
  const { pedir, fim } = montar();
  const { novo, ler } = await livroPronto(pedir);
  const mundo = await novo("lugares", { nome: "Mundo" });
  const reino = await novo("lugares", { nome: "Reino", pai_id: mundo });
  const casa = await novo("lugares", { nome: "Casa", pai_id: reino });
  assert.equal((await pedir("PATCH", `/itens/lugares/${mundo}`, { pai_id: casa })).status, 400);
  await pedir("DELETE", `/itens/lugares/${reino}`);
  assert.equal((await ler()).lugares.find((l) => l.id === casa)?.pai_id, mundo);
  fim();
});

test("juntar etapas leva perguntas, respostas e capítulos", async () => {
  const { pedir, fim } = montar();
  const { novo, ler } = await livroPronto(pedir);
  let d = await ler();
  const [a, b] = d.etapas;
  const cap = await novo("capitulos", { titulo: "Um" });
  await pedir("PUT", `/ligacoes/capitulo_etapa/${cap}`, { ids: [a.id, b.id] });
  const daSegunda = d.perguntas.find((p) => p.etapa_id === b.id)!;
  await pedir("PATCH", `/itens/perguntas/${daSegunda.id}`, { resposta: "A luz apaga." });
  assert.equal((await pedir("POST", `/etapas/${a.id}/juntar`, {})).status, 200);
  d = await ler();
  assert.equal(d.etapas.length, 11);
  assert.equal(d.etapas[0].nome, "Mundo comum e Chamado");
  assert.equal(d.perguntas.filter((p) => p.etapa_id === a.id).length, 4);
  assert.equal(d.perguntas.find((p) => p.id === daSegunda.id)?.resposta, "A luz apaga.");
  assert.deepEqual(d.capitulo_etapa.map((l) => l.etapa_id), [a.id]);
  const ultima = d.etapas.at(-1)!;
  assert.equal((await pedir("POST", `/etapas/${ultima.id}/juntar`, {})).status, 400);
  fim();
});

test("ordem dos capítulos e fase da etapa", async () => {
  const { pedir, fim } = montar();
  const { id, novo, ler } = await livroPronto(pedir);
  const caps = [await novo("capitulos", { titulo: "A" }), await novo("capitulos", { titulo: "B" })];
  await pedir("PUT", `/livros/${id}/ordem/capitulos`, { ids: [caps[1], caps[0]] });
  let d = await ler();
  assert.deepEqual(d.capitulos.map((c) => c.titulo), ["B", "A"]);
  const etapa = d.etapas[0].id;
  assert.equal(faseDaEtapa(etapa, d), 0);
  await pedir("PUT", `/ligacoes/capitulo_etapa/${caps[0]}`, { ids: [etapa] });
  await pedir("PUT", `/capitulos/${caps[0]}/texto`, { texto: doc("Era uma vez"), base: 0 });
  d = await ler();
  assert.equal(faseDaEtapa(etapa, d), 2);
  await pedir("PATCH", `/itens/capitulos/${caps[0]}`, { pronto: true });
  assert.equal(faseDaEtapa(etapa, await ler()), 3);
  fim();
});

test("texto encolhido, conflito e apagado deixam versão ou cópia", async () => {
  const { pedir, fim } = montar();
  const { novo, ler } = await livroPronto(pedir);
  const cap = await novo("capitulos", { titulo: "A promessa" });
  const longo = "palavra ".repeat(100).trim();
  const primeira = await pedir("PUT", `/capitulos/${cap}/texto`, { texto: doc(longo), base: 0 });
  assert.deepEqual(primeira.corpo, { revisao: 1, palavras: 100, conflito: false });
  await pedir("PUT", `/capitulos/${cap}/texto`, { texto: doc("sumiu"), base: 1 });
  let versoes = (await pedir("GET", `/capitulos/${cap}/versoes`)).corpo;
  assert.equal(versoes[0].palavras, 100);
  assert.equal((await pedir("GET", `/versoes/${versoes[0].id}`)).corpo.texto, doc(longo));
  const outraAba = await pedir("PUT", `/capitulos/${cap}/texto`, { texto: doc("outra aba escreveu"), base: 1 });
  assert.equal(outraAba.corpo.conflito, true);
  versoes = (await pedir("GET", `/capitulos/${cap}/versoes`)).corpo;
  assert.equal(versoes.length, 2);
  assert.equal((await pedir("PUT", `/capitulos/${cap}/texto`, { texto: "lixo", base: 3 })).status, 400);
  assert.equal((await pedir("DELETE", `/itens/capitulos/${cap}`)).status, 200);
  assert.equal((await ler()).capitulos.length, 0);
  const apagados = (await pedir("GET", "/copias")).corpo.apagados;
  const volta = (await pedir("POST", "/copias/apagados/restaurar", { arquivo: apagados[0].arquivo })).corpo.id;
  const textos = (await pedir("GET", `/livros/${volta}/textos`)).corpo;
  assert.equal(textos[0].texto, doc("outra aba escreveu"));
  fim();
});

test("copiar e restaurar um livro não perde nada", async () => {
  const { app, pedir, fim } = montar();
  const { id, novo, ler } = await livroPronto(pedir);
  const a = await novo("personagens", { nome: "Nara" });
  const b = await novo("personagens", { nome: "Anselmo" });
  await novo("relacoes", { a_id: a, b_id: b, a_e: "sobrinha", b_e: "tio" });
  const mundo = await novo("lugares", { nome: "Orvalle" });
  const casa = await novo("lugares", { nome: "Farol", pai_id: mundo });
  await pedir("PUT", `/ligacoes/personagem_lugar/${casa}`, { ids: [a, b] });
  const cap = await novo("capitulos", { titulo: "Um" });
  await pedir("PUT", `/capitulos/${cap}/texto`, { texto: doc("Ação, coração e pão."), base: 0 });
  const imagem = (await (await app.request(`http://localhost/api/livros/${id}/imagens`, { method: "POST", body: JPEG })).json()) as { id: string };
  await pedir("PATCH", `/livros/${id}`, { capa_id: imagem.id });
  await pedir("PATCH", `/itens/personagens/${a}`, { imagem_id: imagem.id });
  const original = await ler();
  const pacote = (await pedir("GET", `/livros/${id}/copia`)).corpo;
  const novoLivro = (await pedir("POST", "/copias/arquivo", pacote)).corpo.id;
  const copia = (await pedir("GET", `/livros/${novoLivro}`)).corpo as Dados;
  assert.notEqual(novoLivro, id);
  assert.equal(copia.livro.titulo, "O farol (cópia)");
  const semIds = (d: Dados) => JSON.stringify({ p: d.personagens.map((x) => x.nome), e: d.etapas.map((x) => x.nome), q: d.perguntas.map((x) => x.texto), l: d.lugares.map((x) => [x.nome, d.lugares.find((y) => y.id === x.pai_id)?.nome]), v: d.personagem_lugar.length, r: d.relacoes.map((r) => [d.personagens.find((p) => p.id === r.a_id)?.nome, r.a_e]) });
  assert.equal(semIds(copia), semIds(original));
  assert.equal((await pedir("GET", `/livros/${novoLivro}/textos`)).corpo[0].texto, doc("Ação, coração e pão."));
  const bytes = new Uint8Array(await (await app.request(`http://localhost/api/imagens/${copia.livro.capa_id}`)).arrayBuffer());
  assert.deepEqual(bytes, JPEG);
  assert.equal((await pedir("POST", "/copias/arquivo", { lunar_livro: 1 })).status, 400);
  const quebrado = structuredClone(pacote);
  quebrado.tabelas.relacoes[0].a_id = "nao-existe";
  assert.equal((await pedir("POST", "/copias/arquivo", quebrado)).status, 400);
  assert.equal((await pedir("GET", "/livros")).corpo.length, 2);
  fim();
});

test("cópia diária guarda o fim de cada dia e livro apagado volta", async () => {
  let agora = new Date("2026-12-01T10:00:00");
  const { pedir, pasta, fim } = montar(() => agora);
  const { id, novo } = await livroPronto(pedir);
  await novo("capitulos", { titulo: "Escrito no dia 1" });
  agora = new Date("2026-12-02T09:00:00");
  await novo("capitulos", { titulo: "Escrito no dia 2" });
  assert.deepEqual(readdirSync(join(pasta, "copias")).filter((a) => a.endsWith(".db")), ["2026-12-01.db", "2026-12-02.db"]);
  const livros = (await pedir("GET", "/copias/dias/2026-12-01.db")).corpo;
  assert.equal(livros[0].titulo, "O farol");
  const volta = (await pedir("POST", "/copias/dias/2026-12-01.db/restaurar", { livro_id: id })).corpo.id;
  assert.deepEqual(((await pedir("GET", `/livros/${volta}`)).corpo as Dados).capitulos.map((c) => c.titulo), ["Escrito no dia 1"]);
  await pedir("DELETE", `/livros/${id}`);
  const apagado = (await pedir("GET", "/copias")).corpo.apagados[0];
  const de = (await pedir("POST", "/copias/apagados/restaurar", { arquivo: apagado.arquivo })).corpo.id;
  assert.equal(((await pedir("GET", `/livros/${de}`)).corpo as Dados).capitulos.length, 2);
  assert.equal((await pedir("GET", "/copias/dias/..%2Flunar.db")).status, 404);
  fim();
});

test("ideia vira ficha ou nota sem redigitar", async () => {
  const { pedir, fim } = montar();
  const { novo, ler } = await livroPronto(pedir);
  const i1 = await novo("ideias", { texto: "Um vendedor de mapas." });
  const i2 = await novo("ideias", { texto: "A névoa faz esquecer." });
  await pedir("POST", `/ideias/${i1}/transformar`, { tipo: "personagem", nome: "Tomé" });
  const etapa = (await ler()).etapas[7].id;
  await pedir("POST", `/ideias/${i2}/transformar`, { tipo: "etapa", etapa_id: etapa });
  let d = await ler();
  assert.equal(d.personagens[0].quem, "Um vendedor de mapas.");
  assert.equal(d.etapas[7].notas, "A névoa faz esquecer.");
  assert.equal((await pedir("POST", `/ideias/${i1}/transformar`, { tipo: "lugar", nome: "X" })).status, 409);
  await pedir("DELETE", `/itens/personagens/${d.personagens[0].id}`);
  d = await ler();
  assert.equal(d.ideias.find((i) => i.id === i1)?.virou_tipo, null);
  fim();
});

test("resposta da IA: certa, com texto em volta, cortada, quebrada e de outro formato", () => {
  assert.equal(lerResposta('Claro! ```json\n{"lunar":1,"etapas":[{"id":"a","x":"chave } no texto"}],}\n``` Espero ter ajudado {sorriso}').ok, true);
  for (const [texto, trecho] of [["oi", "Não encontrei"], ['{"etapas":[{"id":', "cortada"], ['{"etapas":[} }', "erro de escrita"], ['{"nome":"x"}', "formato"]] as const) {
    const r = lerResposta(texto);
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.erro, new RegExp(trecho));
  }
});

test("importar da IA só faz o marcado, e desfazer preserva o que a pessoa mexeu", async () => {
  const { pedir, fim } = montar();
  const { id, novo, ler } = await livroPronto(pedir);
  let d = await ler();
  const nara = await novo("personagens", { nome: "Nara", papel_id: d.papeis[0].id, quem: "Acende o farol." });
  await pedir("PATCH", `/itens/perguntas/${d.perguntas[4].id}`, { resposta: "Prometeu ao tio." });
  d = await ler();
  const pedido = montarPedido(d, "organizar");
  assert.ok(pedido.includes("Nara (Herói)") && pedido.includes(d.etapas[2].id.slice(0, 8)) && pedido.includes("Não invente nada"));
  const json = {
    lunar: 1,
    personagens: [{ nome: "nara", quem: "Outra coisa", teme: "Esquecer a mãe" }, { nome: "Vendedor", papel: "vilão", quem: "Vende memórias", sugestao: true }],
    lugares: [{ nome: "Loja", dentro_de: "Serra" }, { nome: "Serra", dentro_de: "Loja" }],
    relacoes: [{ de: "Nara", com: "Vendedor", de_e: "cliente", com_e: "rival" }],
    etapas: [
      { id: d.etapas[2].id.slice(0, 8), respostas: [{ pergunta: d.perguntas[4].id.slice(0, 8), texto: "Tem medo." }, { pergunta: d.perguntas[5].id.slice(0, 8), texto: "O irmão some." }], personagens: ["Nara", "Vendedor", "Ninguém"], lugares: ["Loja"] },
      { id: "inventado", respostas: [{ pergunta: "x", texto: "y" }] },
    ],
  };
  const itens = conferir(d, json);
  const troca = itens.filter((i) => i.tipo === "troca");
  assert.deepEqual(troca.map((i) => i.antes).sort(), ["Acende o farol.", "Prometeu ao tio."]);
  assert.equal(itens.find((i) => i.onde.startsWith("Vendedor"))?.sugestao, true);
  const marcados = itens.filter((i: Item) => i.tipo !== "troca").map((i) => i.acao);
  assert.equal((await pedir("POST", `/livros/${id}/ia`, { acoes: marcados })).status, 201);
  d = await ler();
  assert.equal(d.personagens.find((p) => p.id === nara)?.quem, "Acende o farol.");
  assert.equal(d.personagens.find((p) => p.id === nara)?.teme, "Esquecer a mãe");
  assert.equal(d.perguntas[4].resposta, "Prometeu ao tio.");
  assert.equal(d.perguntas[5].resposta, "O irmão some.");
  assert.equal(d.etapa_personagem.length, 2);
  assert.equal(d.lugares.filter((l) => l.pai_id).length, 1);
  assert.equal(d.relacoes.length, 1);
  await pedir("PATCH", `/itens/perguntas/${d.perguntas[5].id}`, { resposta: "O irmão some no cais." });
  const desfeito = await pedir("POST", `/livros/${id}/ia/${d.desfazer!.id}/desfazer`, {});
  assert.equal(desfeito.corpo.mantidos, 1);
  d = await ler();
  assert.equal(d.perguntas[5].resposta, "O irmão some no cais.");
  assert.deepEqual(d.personagens.map((p) => p.nome), ["Nara"]);
  assert.equal(d.lugares.length, 0);
  assert.equal(d.personagens[0].teme, "");
  assert.equal(d.desfazer, null);
  assert.equal((await pedir("POST", `/livros/${id}/ia`, { acoes: [{ tipo: "mudar", tabela: "livros", id, campo: "titulo", valor: "x" }] })).status, 400);
  fim();
});

test("livro de exemplo vem preenchido, abre uma vez só e pode ser apagado", async () => {
  const { pedir, fim } = montar();
  const id = (await pedir("POST", "/livros/exemplo", {})).corpo.id;
  assert.equal((await pedir("POST", "/livros/exemplo", {})).corpo.id, id);
  const d = (await pedir("GET", `/livros/${id}`)).corpo as Dados;
  assert.equal(d.personagens.length, 4);
  assert.equal(d.relacoes.length, 3);
  assert.equal(d.lugares.filter((l) => l.pai_id).length, 4);
  assert.equal(d.perguntas.filter((p) => p.resposta).length, 9);
  assert.deepEqual(d.capitulos.map((c) => faseDaEtapa(d.capitulo_etapa.find((l) => l.capitulo_id === c.id)!.etapa_id, d)), [3, 2, 1]);
  assert.equal((await pedir("DELETE", `/livros/${id}`)).status, 200);
  assert.notEqual((await pedir("POST", "/livros/exemplo", {})).corpo.id, id);
  fim();
});

test("servidor recusa outro endereço e outro site", async () => {
  const { pedir, fim } = montar();
  assert.equal((await pedir("GET", "/livros", undefined, { host: "mal.com" })).status, 403);
  assert.equal((await pedir("POST", "/livros", { titulo: "x" }, { origin: "http://mal.com" })).status, 403);
  assert.equal((await pedir("POST", "/livros", { titulo: "x" }, { host: "localhost", origin: "http://localhost" })).status, 201);
  const id = (await pedir("GET", "/livros")).corpo[0].id;
  assert.equal((await pedir("POST", `/livros/${id}/novo/versoes`, {})).status, 404);
  assert.equal((await pedir("POST", `/livros/${id}/imagens`, "texto")).status, 400);
  fim();
});
