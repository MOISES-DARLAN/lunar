import assert from "node:assert/strict";
import { test } from "node:test";
import type { Dados } from "../compartilhado/tipos.ts";
import { sql, um } from "../servidor/banco.ts";
import { criarLinkDeSenha } from "../servidor/contas.ts";
import { limparApagados } from "../servidor/livros.ts";
import type { Pedir } from "./apoio.ts";
import { montar } from "./apoio.ts";

const chave = (letra: string) => `${letra.repeat(43)}=`;
const online = (extra = {}) => ({ online: { limiteDeContas: 5, robo: null, ...extra } });
const doc = (texto: string) => JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: texto }] }] });
const JPEG = new Uint8Array(200).fill(7);
JPEG.set([0xff, 0xd8, 0xff]);

async function entrarComo(pedir: Pedir, nome: string, letra = "a") {
  const r = await pedir("POST", "/conta", { nome, email: `${nome}@exemplo.com`, chave: chave(letra) });
  assert.equal(r.status, 201);
  assert.match(r.cookie, /HttpOnly; Secure; SameSite=Strict/);
  const cookie = r.cookie.split(";")[0];
  const meu: Pedir = (m, c, b) => pedir(m, c, b, { cookie });
  return { meu, cookie, id: r.corpo.id as string };
}

test("sem entrar, nada responde além da sessão", async () => {
  const { pedir, fim } = await montar("nuvem", online());
  assert.deepEqual((await pedir("GET", "/sessao")).corpo, { modo: "online", conta: null, robo: null, cuida: false });
  for (const [m, c] of [["GET", "/livros"], ["POST", "/livros"], ["GET", "/apagados"], ["GET", "/conta"], ["POST", "/conta/apagar"], ["POST", "/copias/arquivo"]]) assert.equal((await pedir(m, c, m === "GET" ? undefined : {})).status, 401, c);
  assert.equal((await pedir("GET", "/livros", undefined, { cookie: `lunar_sessao=${"x".repeat(43)}` })).status, 401);
  fim();
});

test("uma conta nunca alcança a outra, em nenhuma rota", async () => {
  const { pedir, db, fim } = await montar("nuvem", online());
  const ana = await entrarComo(pedir, "ana");
  const bia = await entrarComo(pedir, "bia", "b");
  const livro = (await ana.meu("POST", "/livros", { titulo: "Da Ana" })).corpo.id;
  const novo = async (tabela: string, dados: unknown) => (await ana.meu("POST", `/livros/${livro}/novo/${tabela}`, dados)).corpo.id as string;
  const pessoa = await novo("personagens", { nome: "P" });
  const outra = await novo("personagens", { nome: "Q" });
  const relacao = await novo("relacoes", { a_id: pessoa, b_id: outra });
  const lugar = await novo("lugares", { nome: "L" });
  const ideia = await novo("ideias", { texto: "I" });
  const cap = await novo("capitulos", { titulo: "C" });
  const imagem = (await ana.meu("POST", `/livros/${livro}/imagens`, JPEG)).corpo.id;
  await ana.meu("PUT", `/capitulos/${cap}/texto`, { texto: doc("um dois três quatro cinco seis sete oito nove dez onze doze"), base: 0 });
  await ana.meu("PUT", `/capitulos/${cap}/texto`, { texto: doc("um"), base: 1 });
  const versao = (await ana.meu("GET", `/capitulos/${cap}/versoes`)).corpo[0].id;
  const d = (await ana.meu("GET", `/livros/${livro}`)).corpo as Dados;
  const retrato = async () => JSON.stringify([(await ana.meu("GET", `/livros/${livro}/copia`)).corpo.tabelas, (await ana.meu("GET", "/livros")).corpo]);
  const antes = await retrato();
  const rotas: [string, string, unknown?][] = [
    ["GET", `/livros/${livro}`], ["PATCH", `/livros/${livro}`, { titulo: "x" }], ["DELETE", `/livros/${livro}`], ["POST", `/livros/${livro}/comecar`, { mundo: "x" }], ["GET", `/livros/${livro}/copia`], ["GET", `/livros/${livro}/textos`],
    ["POST", `/livros/${livro}/imagens`, JPEG], ["GET", `/imagens/${imagem}`], ["PUT", `/imagens/${imagem}`, JPEG], ["POST", `/livros/${livro}/ia`, { acoes: [{ tipo: "lugar", nome: "x" }] }], ["POST", `/livros/${livro}/ia/x/desfazer`, {}],
    ["POST", `/livros/${livro}/novo/ideias`, { texto: "x" }], ["POST", `/ideias/${ideia}/transformar`, { tipo: "lugar", nome: "x" }], ["POST", `/etapas/${d.etapas[0].id}/juntar`, {}], ["PUT", `/livros/${livro}/ordem/capitulos`, { ids: [cap] }],
    ["PUT", `/ligacoes/capitulo_etapa/${cap}`, { ids: [] }], ["GET", `/capitulos/${cap}`], ["PUT", `/capitulos/${cap}/texto`, { texto: doc("x"), base: 2 }], ["GET", `/capitulos/${cap}/versoes`], ["GET", `/versoes/${versao}`],
    ...[["personagens", pessoa], ["relacoes", relacao], ["lugares", lugar], ["ideias", ideia], ["capitulos", cap], ["etapas", d.etapas[0].id], ["perguntas", d.perguntas[0].id], ["papeis", d.papeis[0].id]].flatMap(([t, id]): [string, string, unknown?][] => [["PATCH", `/itens/${t}/${id}`, { nome: "x", texto: "x", titulo: "x" }], ["DELETE", `/itens/${t}/${id}`]]),
  ];
  for (const [m, c, b] of rotas) assert.equal((await bia.meu(m, c, b)).status, 404, `${m} ${c}`);
  const dela = (await bia.meu("POST", "/livros", {})).corpo.id;
  const p = (await bia.meu("POST", `/livros/${dela}/novo/personagens`, { nome: "B" })).corpo.id;
  assert.equal((await bia.meu("POST", `/livros/${dela}/novo/relacoes`, { a_id: p, b_id: pessoa })).status, 400);
  assert.equal((await bia.meu("PATCH", `/livros/${dela}`, { capa_id: imagem })).status, 400);
  assert.equal((await bia.meu("PATCH", `/itens/personagens/${p}`, { imagem_id: imagem })).status, 400);
  const etapaDela = ((await bia.meu("GET", `/livros/${dela}`)).corpo as Dados).etapas[0].id;
  await bia.meu("PUT", `/ligacoes/etapa_personagem/${etapaDela}`, { ids: [pessoa] });
  await bia.meu("PUT", `/livros/${dela}/ordem/capitulos`, { ids: [cap] });
  assert.equal(((await bia.meu("GET", `/livros/${dela}`)).corpo as Dados).etapa_personagem.length, 0);
  assert.equal(await retrato(), antes);
  await ana.meu("DELETE", `/itens/capitulos/${cap}`);
  assert.equal((await bia.meu("POST", `/apagados/capitulos/${cap}/recuperar`, {})).status, 404);
  await ana.meu("DELETE", `/livros/${livro}`);
  assert.equal((await bia.meu("GET", "/apagados")).corpo.livros.length, 0);
  for (const m of ["POST", "DELETE"]) assert.equal((await bia.meu(m, `/apagados/livros/${livro}${m === "POST" ? "/recuperar" : ""}`, m === "POST" ? {} : undefined)).status, 404);
  assert.ok(await um(db, "SELECT id FROM livros WHERE id = ?", livro));
  fim();
});

test("criar conta, entrar, errar a senha e sair", async () => {
  const { pedir, db, fim } = await montar("nuvem", online({ limiteDeContas: 2 }));
  const ana = await entrarComo(pedir, "ana");
  assert.equal((await pedir("POST", "/conta", { nome: "x", email: "ANA@exemplo.com ", chave: chave("b") })).status, 409);
  for (const ruim of [{ nome: "", email: "a@b.co", chave: chave("a") }, { nome: "a", email: "sem-arroba", chave: chave("a") }, { nome: "a", email: "a@b.co", chave: "curta" }]) assert.equal((await pedir("POST", "/conta", ruim)).status, 400);
  await entrarComo(pedir, "bia");
  assert.equal((await pedir("POST", "/conta", { nome: "c", email: "c@d.co", chave: chave("a") })).status, 403);
  const guardada = await um(db, "SELECT * FROM usuarios WHERE id = ?", ana.id);
  assert.ok(!JSON.stringify(guardada).includes(chave("a")));
  const entrar = (letra: string, email = "ana@exemplo.com") => pedir("POST", "/entrar", { email, chave: chave(letra) });
  assert.equal((await entrar("b")).status, 403);
  assert.deepEqual((await entrar("b", "ninguem@exemplo.com")).corpo, (await entrar("b")).corpo);
  const segundo = await entrar("a");
  assert.equal(segundo.status, 200);
  assert.equal((await ana.meu("GET", "/conta")).corpo.aparelhos, 2);
  await ana.meu("POST", "/conta/sair-dos-outros", {});
  assert.equal((await pedir("GET", "/livros", undefined, { cookie: segundo.cookie.split(";")[0] })).status, 401);
  await ana.meu("POST", "/sair", {});
  assert.equal((await ana.meu("GET", "/livros")).status, 401);
  for (let i = 0; i < 10; i++) await entrar("b");
  assert.equal((await entrar("a")).status, 429);
  fim();
});

test("trocar senha, e-mail e apagar a conta pedem a senha certa", async () => {
  const { pedir, db, fim } = await montar("nuvem", online());
  const ana = await entrarComo(pedir, "ana");
  await entrarComo(pedir, "bia");
  await ana.meu("POST", "/livros/exemplo", {});
  assert.equal((await ana.meu("POST", "/conta/senha", { chave: chave("x"), nova: chave("n") })).status, 403);
  assert.equal((await ana.meu("POST", "/conta/senha", { chave: chave("a"), nova: chave("n") })).status, 200);
  assert.equal((await ana.meu("PATCH", "/conta", { nome: "Ana Maria", email: "ana@exemplo.com" })).corpo.nome, "Ana Maria");
  assert.equal((await ana.meu("PATCH", "/conta", { nome: "Ana", email: "nova@exemplo.com" })).status, 403);
  assert.equal((await ana.meu("PATCH", "/conta", { nome: "Ana", email: "bia@exemplo.com", chave: chave("n"), nova: chave("m") })).status, 409);
  assert.equal((await ana.meu("PATCH", "/conta", { nome: "Ana", email: "nova@exemplo.com", chave: chave("n"), nova: chave("m") })).status, 200);
  assert.equal((await pedir("POST", "/entrar", { email: "nova@exemplo.com", chave: chave("m") })).status, 200);
  assert.equal((await ana.meu("POST", "/conta/apagar", { chave: chave("a") })).status, 403);
  assert.equal((await ana.meu("POST", "/conta/apagar", { chave: chave("m") })).status, 200);
  for (const t of ["livros", "personagens", "capitulos", "sessoes"]) assert.equal((await um<{ n: number }>(db, `SELECT COUNT(*) AS n FROM ${t}`))!.n, t === "sessoes" ? 1 : 0, t);
  fim();
});

test("link de nova senha: vale uma vez, vence e derruba os outros aparelhos", async () => {
  const { pedir, db, fim } = await montar("nuvem", online());
  const ana = await entrarComo(pedir, "ana");
  assert.deepEqual((await pedir("POST", "/esqueci", { email: "ninguem@exemplo.com" })).corpo, (await pedir("POST", "/esqueci", { email: "ana@exemplo.com" })).corpo);
  const pedido = (await um<{ id: string }>(db, "SELECT id FROM pedidos_de_senha"))!.id;
  const link = await criarLinkDeSenha();
  const ativar = (expira: string) => db.gravar([sql("UPDATE pedidos_de_senha SET token_hash = ?, expira_em = ? WHERE id = ?", link.token_hash, expira, pedido)]);
  await ativar("2020-01-01T00:00:00.000Z");
  assert.equal((await pedir("POST", "/nova-senha/conferir", { token: link.token })).status, 404);
  await ativar(link.expira_em);
  assert.equal((await pedir("POST", "/nova-senha/conferir", { token: link.token })).corpo.email, "ana@exemplo.com");
  const r = await pedir("POST", "/nova-senha", { token: link.token, chave: chave("z") });
  assert.equal(r.status, 200);
  assert.equal((await ana.meu("GET", "/livros")).status, 401);
  assert.equal((await pedir("GET", "/livros", undefined, { cookie: r.cookie.split(";")[0] })).status, 200);
  assert.equal((await pedir("POST", "/nova-senha", { token: link.token, chave: chave("q") })).status, 404);
  assert.equal((await pedir("POST", "/entrar", { email: "ana@exemplo.com", chave: chave("a") })).status, 403);
  fim();
});

test("robô barrado e criação em série limitada", async () => {
  const { pedir, fim } = await montar("nuvem", online({ limiteDeContas: 100, robo: { chave: "k", confere: async (r: string) => r === "gente" } }));
  const criar = (i: number, robo?: string) => pedir("POST", "/conta", { nome: "x", email: `x${i}@exemplo.com`, chave: chave("a"), robo });
  assert.equal((await criar(0)).status, 403);
  assert.equal((await criar(0, "robô")).status, 403);
  for (let i = 1; i <= 18; i++) assert.equal((await criar(i, "gente")).status, 201);
  assert.equal((await criar(99, "gente")).status, 429);
  fim();
});

test("errar a senha de alguém não tranca a conta da pessoa", async () => {
  const { pedir, fim } = await montar("nuvem", online({ robo: { chave: "k", confere: async (r: string) => r === "gente" } }));
  await pedir("POST", "/conta", { nome: "Ana", email: "ana@exemplo.com", chave: chave("a"), robo: "gente" });
  const entrar = (letra: string, ip: string, robo?: string) => pedir("POST", "/entrar", { email: "ana@exemplo.com", chave: chave(letra), robo }, { "cf-connecting-ip": ip });
  for (let i = 0; i < 70; i++) await entrar("x", `10.0.0.${i % 14}`);
  const semProva = await entrar("a", "200.1.1.1");
  assert.deepEqual([semProva.status, semProva.corpo.robo], [403, true]);
  assert.equal((await entrar("a", "200.1.1.1", "gente")).status, 200);
  fim();
});

test("cada conta tem um limite de espaço e continua podendo liberar", async () => {
  const { pedir, fim } = await montar("nuvem", online({ espacoPorConta: 60_000 }));
  const ana = await entrarComo(pedir, "ana");
  const bia = await entrarComo(pedir, "bia");
  const livro = (await ana.meu("POST", "/livros", {})).corpo.id;
  const cap = (await ana.meu("POST", `/livros/${livro}/novo/capitulos`, { titulo: "x" })).corpo.id;
  for (let i = 0; i < 12; i++) assert.equal((await ana.meu("PUT", `/capitulos/${cap}/texto`, { texto: doc(`${"p ".repeat(5000)}${i}`), base: i })).status, 200, `salvamento ${i}`);
  const foto = new Uint8Array(40_000).fill(7);
  foto.set([0xff, 0xd8, 0xff]);
  assert.equal((await ana.meu("POST", `/livros/${livro}/imagens`, foto)).status, 413);
  assert.equal((await ana.meu("PUT", `/capitulos/${cap}/texto`, { texto: doc("p ".repeat(40_000)), base: 12 })).status, 413);
  assert.equal((await ana.meu("GET", `/capitulos/${cap}`)).corpo.revisao, 12);
  const { espaco, limite } = (await ana.meu("GET", "/conta")).corpo;
  assert.ok(espaco > 10_000 && espaco < limite);
  assert.equal((await bia.meu("POST", "/livros", {})).status, 201);
  await ana.meu("DELETE", `/livros/${livro}`);
  await ana.meu("DELETE", `/apagados/livros/${livro}`);
  assert.equal((await ana.meu("POST", "/livros", {})).status, 201);
  fim();
});

test("só quem cuida vê os pedidos de senha e gera o link", async () => {
  const dono = { limiteDeContas: 5, robo: null, quemCuida: "" };
  const { pedir, fim } = await montar("nuvem", { online: dono });
  const moi = await entrarComo(pedir, "moi");
  const ana = await entrarComo(pedir, "ana");
  dono.quemCuida = moi.id;
  await pedir("POST", "/esqueci", { email: "ana@exemplo.com" });
  assert.equal((await ana.meu("GET", "/sessao")).corpo.cuida, false);
  assert.equal((await moi.meu("GET", "/sessao")).corpo.cuida, true);
  assert.equal((await ana.meu("GET", "/pedidos-de-senha")).status, 404);
  const [pedido] = (await moi.meu("GET", "/pedidos-de-senha")).corpo;
  assert.deepEqual([pedido.email, pedido.com_link, "token_hash" in pedido], ["ana@exemplo.com", 0, false]);
  assert.equal((await ana.meu("POST", `/pedidos-de-senha/${pedido.id}/link`, {})).status, 404);
  const { token } = (await moi.meu("POST", `/pedidos-de-senha/${pedido.id}/link`, {})).corpo;
  assert.equal((await pedir("POST", "/nova-senha", { token, chave: chave("n") })).status, 200);
  assert.equal((await moi.meu("GET", "/pedidos-de-senha")).corpo.length, 0);
  fim();
});

test("apagados somem depois de 30 dias, e só eles", async () => {
  const { pedir, db, fim } = await montar("nuvem", online());
  const { meu } = await entrarComo(pedir, "ana");
  const [velho, novo, vivo] = await Promise.all([1, 2, 3].map(async () => (await meu("POST", "/livros", {})).corpo.id as string));
  await meu("DELETE", `/livros/${velho}`);
  await meu("DELETE", `/livros/${novo}`);
  await db.gravar([sql("UPDATE livros SET apagado_em = ? WHERE id = ?", new Date(Date.now() - 31 * 864e5).toISOString(), velho)]);
  await limparApagados(db);
  assert.deepEqual((await meu("GET", "/apagados")).corpo.livros.map((l: { id: string }) => l.id), [novo]);
  assert.deepEqual((await meu("GET", "/livros")).corpo.map((l: { id: string }) => l.id), [vivo]);
  assert.equal((await meu("DELETE", `/apagados/livros/${novo}`)).status, 200);
  assert.equal((await meu("GET", "/apagados")).corpo.livros.length, 0);
  fim();
});

test("banco da versão 1 abre na versão nova sem perder nada", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtempSync, readFileSync, readdirSync, rmSync } = await import("node:fs");
  const { abrirSqlite } = await import("../servidor/sqlite.ts");
  const { lerTudo } = await import("../servidor/livros.ts");
  const pasta = mkdtempSync(".temp/teste-");
  const velho = new DatabaseSync(`${pasta}/lunar.db`);
  velho.exec(readFileSync("migrations/0001_inicial.sql", "utf8"));
  velho.exec("PRAGMA user_version = 1; INSERT INTO livros (id, titulo, criado_em, atualizado_em) VALUES ('l', 'Antigo', '2026', '2026'); INSERT INTO capitulos (id, livro_id, titulo, texto, palavras, ordem) VALUES ('c', 'l', 'Um', 'texto', 9, 1);");
  velho.close();
  const db = abrirSqlite(`${pasta}/lunar.db`);
  const d = await lerTudo(db, "l");
  assert.deepEqual([d.livro.titulo, d.livro.capa_cor, d.capitulos[0].palavras], ["Antigo", "petroleo", 9]);
  assert.equal((await um(db, "SELECT dono_id FROM livros"))?.dono_id, "local");
  assert.ok(readdirSync(pasta).some((a) => a.startsWith("antes-da-versao-")));
  db.fechar();
  rmSync(pasta, { recursive: true, force: true });
});
