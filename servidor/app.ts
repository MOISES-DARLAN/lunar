import { Hono } from "hono";
import type { Context } from "hono";
import { ehCor, ehDesenho } from "../compartilhado/capas.ts";
import { abrirTerreno } from "../compartilhado/terreno.ts";
import { contarPalavras, lerDocumento } from "../compartilhado/texto.ts";
import type { Sessao } from "../compartilhado/tipos.ts";
import type { Arquivos } from "./arquivos.ts";
import type { Banco, Comando, Linha } from "./banco.ts";
import { Recusa, agora, inserir, listar, novoId, proximaOrdem, sql, um } from "./banco.ts";
import type { Online } from "./contas.ts";
import { contaDaSessao, rotasDeConta, sessaoOnline } from "./contas.ts";
import type { Copias } from "./copias.ts";
import { reservarEspaco } from "./espaco.ts";
import { abrirExemplo } from "./exemplo.ts";
import { desfazerImportacao, ficaEmCirculo, importarDaIA } from "./ia.ts";
import { comecar, exportarLivro, lerTudo, limparApagados, livroNovo, restaurarLivro } from "./livros.ts";

type Tipo = "texto" | "nome" | "sim_nao" | "ato" | "desenho" | "cor" | "ponto" | `id:${string}`;
const IMAGEM: Tipo = "id:imagens";
const CAMPOS: Record<string, Record<string, Tipo>> = {
  livros: { titulo: "nome", autor: "texto", dedicatoria: "texto", sinopse: "texto", sobre_autor: "texto", titulo_na_capa: "sim_nao", capa_id: IMAGEM, capa_desenho: "desenho", capa_cor: "cor", mapa_no_livro: "sim_nao" },
  ideias: { texto: "texto" },
  papeis: { nome: "nome" },
  personagens: { nome: "nome", papel_id: "id:papeis", imagem_id: IMAGEM, quem: "texto", aparencia: "texto", personalidade: "texto", quer: "texto", teme: "texto", segredo: "texto", historia: "texto" },
  relacoes: { a_id: "id:personagens", b_id: "id:personagens", a_e: "texto", b_e: "texto", texto: "texto" },
  lugares: { nome: "nome", descricao: "texto", pai_id: "id:lugares", imagem_id: IMAGEM, mapa_x: "ponto", mapa_y: "ponto", mapa_tipo: "texto", no_mapa_id: "id:lugares" },
  etapas: { nome: "nome", explica: "texto", notas: "texto", ato: "ato", pulada: "sim_nao" },
  perguntas: { etapa_id: "id:etapas", texto: "nome", resposta: "texto" },
  capitulos: { titulo: "texto", pronto: "sim_nao" },
};
const NOVAS = Object.keys(CAMPOS).filter((t) => t !== "livros");
const LIGACOES: Record<string, [string, string, string, string]> = {
  personagem_lugar: ["lugar_id", "lugares", "personagem_id", "personagens"],
  etapa_personagem: ["etapa_id", "etapas", "personagem_id", "personagens"],
  etapa_lugar: ["etapa_id", "etapas", "lugar_id", "lugares"],
  capitulo_etapa: ["capitulo_id", "capitulos", "etapa_id", "etapas"],
};
const LIMITE = 200_000;
const LIMITE_DO_CAPITULO = 1_800_000;
const INTERVALO_DE_VERSAO = 10 * 60 * 1000;
const VERSOES_GUARDADAS = 60;
const VERSOES_DO_MAPA = 15;
const LIMITE_DO_MAPA = 120_000;
const SEM_LOGIN = new Set(["/api/sessao", "/api/entrar", "/api/sair", "/api/esqueci", "/api/nova-senha", "/api/nova-senha/conferir"]);
const LOCAL = "local";

export type Opcoes = { db: Banco; arquivos: Arquivos; copias?: Copias; online?: Online };
type Ambiente = { Variables: { dono: string } };

export function criarApp({ db, arquivos, copias, online }: Opcoes) {
  const app = new Hono<Ambiente>();
  type C = Context<Ambiente>;

  app.onError((erro, c) => {
    if (erro instanceof Recusa) return c.json({ erro: erro.message, ...(erro.pedeRobo ? { robo: true } : {}) }, erro.status);
    console.error(erro);
    return c.json({ erro: "A Lunar não conseguiu concluir. Nada foi perdido; tente de novo." }, 500);
  });

  app.use("/api/*", async (c, proximo) => {
    const host = c.req.header("host") ?? new URL(c.req.url).host;
    if (!online && !["localhost", "127.0.0.1"].includes(host.replace(/:\d+$/, ""))) return c.json({ erro: "Endereço não permitido." }, 403);
    if (c.req.header("sec-fetch-site") === "cross-site") return c.json({ erro: "Pedido não permitido." }, 403);
    if (c.req.method !== "GET") {
      const origem = c.req.header("origin");
      if (origem && (!URL.canParse(origem) || new URL(origem).host !== host)) return c.json({ erro: "Pedido não permitido." }, 403);
      copias?.antesDeGravar();
    }
    const caminho = new URL(c.req.url).pathname;
    if (!online) c.set("dono", LOCAL);
    else if (!SEM_LOGIN.has(caminho) && !(caminho === "/api/conta" && c.req.method === "POST")) {
      const conta = await contaDaSessao(db, c);
      if (!conta) return c.json({ erro: "Entre na sua conta para continuar." }, 401);
      c.set("dono", conta.id);
      if (["POST", "PUT", "PATCH"].includes(c.req.method) && !caminho.startsWith("/api/conta")) {
        const pesado = c.req.method !== "PATCH" && (caminho.includes("/imagens") || caminho === "/api/copias/arquivo");
        await reservarEspaco(db, conta.id, (await c.req.arrayBuffer()).byteLength, pesado, online.espacoPorConta);
      }
    }
    await proximo();
    if (!c.res.headers.has("cache-control")) c.header("cache-control", "no-store");
  });

  app.get("/api/sessao", async (c) => {
    const sessao: Sessao = online ? await sessaoOnline(db, c, online) : { modo: "local", conta: { id: LOCAL, nome: "", email: "" }, robo: null };
    return c.json(sessao);
  });
  if (online) rotasDeConta(app as unknown as Hono, db, online);

  const corpo = async (c: C): Promise<Record<string, unknown>> => {
    const dados = await c.req.json().catch(() => null);
    if (typeof dados !== "object" || dados === null) throw new Recusa("Pedido inválido.");
    return dados as Record<string, unknown>;
  };
  const sumiu = () => new Recusa("Este item não existe mais. Atualize a página.", 404);
  const livroDe = async (c: C, id = c.req.param("id") ?? ""): Promise<string> => {
    const livro = await um<{ id: string }>(db, "SELECT id FROM livros WHERE id = ? AND dono_id = ? AND apagado_em IS NULL", id, c.get("dono"));
    if (!livro) throw sumiu();
    return livro.id;
  };
  const linhaDe = async (c: C, tabela: string, id = c.req.param("id") ?? ""): Promise<Linha> => {
    const linha = await um(db, `SELECT t.* FROM ${tabela} t JOIN livros l ON l.id = t.livro_id WHERE t.id = ? AND l.dono_id = ? AND l.apagado_em IS NULL${tabela === "capitulos" ? " AND t.apagado_em IS NULL" : ""}`, id, c.get("dono"));
    if (!linha) throw sumiu();
    return linha;
  };
  const tocar = (livroId: string): Comando => sql("UPDATE livros SET atualizado_em = ? WHERE id = ?", agora(), livroId);
  const mudar = (tabela: string, id: string, mudancas: Linha): Comando[] => {
    const campos = Object.keys(mudancas);
    return campos.length ? [sql(`UPDATE ${tabela} SET ${campos.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`, ...Object.values(mudancas), id)] : [];
  };
  const soltarImagem = (id: unknown): Comando[] =>
    typeof id === "string" ? [sql("DELETE FROM imagens WHERE id = ? AND NOT EXISTS (SELECT 1 FROM livros WHERE capa_id = imagens.id) AND NOT EXISTS (SELECT 1 FROM personagens WHERE imagem_id = imagens.id) AND NOT EXISTS (SELECT 1 FROM lugares WHERE imagem_id = imagens.id)", id)] : [];

  const validar = async (tabela: string, livroId: string, dados: Record<string, unknown>): Promise<Linha> => {
    const saida: Linha = {};
    for (const [campo, tipo] of Object.entries(CAMPOS[tabela])) {
      if (!Object.hasOwn(dados, campo)) continue;
      const valor = dados[campo];
      if (tipo === "texto" || tipo === "nome") {
        if (typeof valor !== "string") throw new Recusa("Texto inválido.");
        if (valor.length > LIMITE) throw new Recusa("Este texto é grande demais para este campo.");
        saida[campo] = valor;
      } else if (tipo === "sim_nao") saida[campo] = valor ? 1 : 0;
      else if (tipo === "ato") {
        if (valor !== 1 && valor !== 2 && valor !== 3) throw new Recusa("Parte da história inválida.");
        saida[campo] = valor;
      } else if (tipo === "ponto") {
        if (valor !== null && (typeof valor !== "number" || !Number.isFinite(valor) || Math.abs(valor) > 10)) throw new Recusa("Posição inválida no mapa.");
        saida[campo] = valor;
      } else if (tipo === "desenho" || tipo === "cor") {
        if (!(tipo === "desenho" ? ehDesenho(valor) : ehCor(valor))) throw new Recusa("Capa inválida.");
        saida[campo] = valor as string;
      } else {
        if (valor !== null && (typeof valor !== "string" || !(await um(db, `SELECT id FROM ${tipo.slice(3)} WHERE id = ? AND livro_id = ?`, valor, livroId)))) {
          throw new Recusa("O item escolhido não existe mais. Atualize a página.");
        }
        saida[campo] = valor as string | null;
      }
    }
    return saida;
  };

  app.get("/api/livros", async (c) =>
    c.json(await listar(db, `SELECT l.id, l.titulo, l.autor, l.capa_id, l.titulo_na_capa, l.capa_desenho, l.capa_cor, l.atualizado_em,
      (SELECT COUNT(*) FROM capitulos c WHERE c.livro_id = l.id AND c.apagado_em IS NULL) AS capitulos,
      (SELECT COALESCE(SUM(palavras), 0) FROM capitulos c WHERE c.livro_id = l.id AND c.apagado_em IS NULL) AS palavras,
      (SELECT c.id FROM capitulos c WHERE c.livro_id = l.id AND c.apagado_em IS NULL AND c.pronto = 0 ORDER BY c.palavras > 0 DESC, c.ordem LIMIT 1) AS ultimo_capitulo
      FROM livros l WHERE l.dono_id = ? AND l.apagado_em IS NULL ORDER BY l.atualizado_em DESC`, c.get("dono"))),
  );
  app.post("/api/livros", async (c) => {
    const { id, comandos } = livroNovo(c.get("dono"), await corpo(c));
    await db.gravar(comandos);
    return c.json({ id }, 201);
  });
  app.post("/api/livros/exemplo", async (c) => c.json(await abrirExemplo(db, c.get("dono")), 201));
  app.get("/api/livros/:id", async (c) => c.json(await lerTudo(db, c.req.param("id"), c.get("dono"))));
  app.patch("/api/livros/:id", async (c) => {
    const id = await livroDe(c);
    const mudancas = await validar("livros", id, await corpo(c));
    const antes = "capa_id" in mudancas ? (await um(db, "SELECT capa_id FROM livros WHERE id = ?", id))?.capa_id : null;
    await db.gravar([...mudar("livros", id, mudancas), tocar(id), ...(antes !== mudancas.capa_id ? soltarImagem(antes) : [])]);
    return c.json({ ok: true });
  });
  app.delete("/api/livros/:id", async (c) => {
    await db.gravar([sql("UPDATE livros SET apagado_em = ? WHERE id = ?", agora(), await livroDe(c))]);
    return c.json({ ok: true });
  });
  app.post("/api/livros/:id/comecar", async (c) => {
    const id = await livroDe(c);
    const dados = await corpo(c);
    const t = (k: string) => (typeof dados[k] === "string" ? (dados[k] as string).trim().slice(0, LIMITE) : "");
    await comecar(db, id, { mundo: t("mundo"), nome: t("nome"), quem: t("quem"), quer: t("quer"), obstaculo: t("obstaculo") });
    return c.json({ ok: true });
  });
  app.get("/api/livros/:id/copia", async (c) => c.json(await exportarLivro(db, await livroDe(c))));
  app.get("/api/livros/:id/textos", async (c) => c.json(await listar(db, "SELECT id, titulo, texto, ordem FROM capitulos WHERE livro_id = ? AND apagado_em IS NULL ORDER BY ordem, id", await livroDe(c))));
  app.post("/api/livros/:id/imagens", async (c) => {
    const livro_id = await livroDe(c);
    const id = novoId();
    await db.gravar([inserir("imagens", { id, livro_id, ...arquivos.guardar(new Uint8Array(await c.req.arrayBuffer())) })]);
    return c.json({ id }, 201);
  });
  app.get("/api/imagens/:id", async (c) => {
    const bytes = arquivos.ler(await linhaDe(c, "imagens"));
    if (!bytes) throw new Recusa("Imagem não encontrada.", 404);
    return c.body(bytes, 200, { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" });
  });
  app.put("/api/imagens/:id", async (c) => {
    const imagem = await linhaDe(c, "imagens");
    if (imagem.arquivo || imagem.dados) throw new Recusa("Esta imagem já foi enviada.", 409);
    await db.gravar(mudar("imagens", String(imagem.id), arquivos.guardar(new Uint8Array(await c.req.arrayBuffer()))));
    return c.json({ ok: true });
  });

  app.post("/api/livros/:id/ia", async (c) => {
    const id = await livroDe(c);
    const registro = await importarDaIA(db, id, (await corpo(c)).acoes as never);
    await db.gravar([tocar(id)]);
    return c.json({ quantos: registro.quantos }, 201);
  });
  app.post("/api/livros/:id/ia/:importacao/desfazer", async (c) => c.json(await desfazerImportacao(db, await livroDe(c), c.req.param("importacao"))));

  app.post("/api/livros/:id/novo/:tabela", async (c) => {
    const livro_id = await livroDe(c);
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const linha = await validar(tabela, livro_id, await corpo(c));
    if ("nome" in CAMPOS[tabela] && !String(linha.nome ?? "").trim()) throw new Recusa("Dê um nome antes de criar.");
    if (tabela === "etapas") linha.ato ??= 1;
    if (tabela === "relacoes" && (!linha.a_id || !linha.b_id || linha.a_id === linha.b_id)) throw new Recusa("Escolha outra pessoa para ligar.");
    if (tabela === "perguntas" && (!linha.etapa_id || !String(linha.texto ?? "").trim())) throw new Recusa("Escreva a pergunta.");
    if (tabela === "ideias" && !String(linha.texto ?? "").trim()) throw new Recusa("Escreva a ideia.");
    const id = novoId();
    const nova = { id, livro_id, ...linha };
    const campos = Object.keys(nova);
    const [[criada]] = await db.consultar([
      sql(`INSERT INTO ${tabela} (${campos.join(", ")}, ordem) VALUES (${campos.map(() => "?").join(", ")}, (SELECT COALESCE(MAX(ordem), 0) + 1 FROM ${tabela} WHERE livro_id = ?)) RETURNING *`, ...Object.values(nova), livro_id),
      tocar(livro_id),
    ]);
    return c.json({ id, linha: criada }, 201);
  });
  app.post("/api/ideias/:id/transformar", async (c) => {
    const ideia = await linhaDe(c, "ideias");
    const livro_id = String(ideia.livro_id);
    const { tipo, nome, etapa_id } = await corpo(c);
    if (ideia.virou_tipo) throw new Recusa("Esta ideia já foi usada.", 409);
    let destino: string = novoId();
    const comandos: Comando[] = [];
    if (tipo === "etapa") {
      destino = String(etapa_id);
      const etapa = await um<{ notas: string }>(db, "SELECT notas FROM etapas WHERE id = ? AND livro_id = ?", destino, livro_id);
      if (!etapa) throw new Recusa("Escolha a etapa do enredo.");
      comandos.push(sql("UPDATE etapas SET notas = ? WHERE id = ?", [etapa.notas.trim(), String(ideia.texto).trim()].filter(Boolean).join("\n"), destino));
    } else if (tipo === "personagem" || tipo === "lugar") {
      if (typeof nome !== "string" || !nome.trim()) throw new Recusa("Dê um nome antes de criar.");
      const tabela = tipo === "personagem" ? "personagens" : "lugares";
      comandos.push(inserir(tabela, { id: destino, livro_id, nome: nome.trim(), [tipo === "personagem" ? "quem" : "descricao"]: ideia.texto, ordem: await proximaOrdem(db, tabela, livro_id) }));
    } else throw new Recusa("Escolha no que a ideia vai virar.");
    await db.gravar([...comandos, sql("UPDATE ideias SET virou_tipo = ?, virou_id = ? WHERE id = ?", tipo, destino, ideia.id), tocar(livro_id)]);
    return c.json({ id: destino }, 201);
  });
  app.post("/api/etapas/:id/juntar", async (c) => {
    const etapa = await linhaDe(c, "etapas");
    const livro_id = String(etapa.livro_id);
    const todas = await listar(db, "SELECT * FROM etapas WHERE livro_id = ? ORDER BY ato, ordem, id", livro_id);
    const seguinte = todas[todas.findIndex((e) => e.id === etapa.id) + 1];
    if (!seguinte) throw new Recusa("Esta é a última etapa. Não há outra depois dela para juntar.");
    const unir = (k: string) => [etapa[k], seguinte[k]].map((t) => String(t).trim()).filter(Boolean).join("\n");
    await db.gravar([
      sql("UPDATE etapas SET nome = ?, explica = ?, notas = ?, pulada = 0 WHERE id = ?", `${etapa.nome} e ${seguinte.nome}`, unir("explica"), unir("notas"), etapa.id),
      sql("UPDATE perguntas SET etapa_id = ? WHERE etapa_id = ?", etapa.id, seguinte.id),
      ...["etapa_personagem", "etapa_lugar", "capitulo_etapa"].map((t) => sql(`UPDATE OR IGNORE ${t} SET etapa_id = ? WHERE etapa_id = ?`, etapa.id, seguinte.id)),
      sql("UPDATE ideias SET virou_id = ? WHERE virou_id = ?", etapa.id, seguinte.id),
      sql("DELETE FROM etapas WHERE id = ?", seguinte.id),
      tocar(livro_id),
    ]);
    return c.json({ ok: true });
  });
  app.put("/api/livros/:id/ordem/:tabela", async (c) => {
    const livro_id = await livroDe(c);
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const { ids } = await corpo(c);
    if (!Array.isArray(ids) || ids.length > 5000) throw new Recusa("Pedido inválido.");
    await db.gravar([...ids.map((id, i) => sql(`UPDATE ${tabela} SET ordem = ? WHERE id = ? AND livro_id = ?`, i + 1, String(id), livro_id)), tocar(livro_id)]);
    return c.json({ ok: true });
  });
  app.put("/api/ligacoes/:nome/:id", async (c) => {
    const nome = c.req.param("nome");
    if (!Object.hasOwn(LIGACOES, nome)) throw new Recusa("Pedido inválido.", 404);
    const [colunaDono, tabelaDono, coluna, tabela] = LIGACOES[nome];
    const dono = await linhaDe(c, tabelaDono);
    const { ids } = await corpo(c);
    if (!Array.isArray(ids) || ids.length > 5000) throw new Recusa("Pedido inválido.");
    await db.gravar([
      sql(`DELETE FROM ${nome} WHERE ${colunaDono} = ?`, dono.id),
      ...[...new Set(ids.map(String))].map((id) => sql(`INSERT INTO ${nome} (livro_id, ${colunaDono}, ${coluna}) SELECT livro_id, ?, id FROM ${tabela} WHERE id = ? AND livro_id = ?`, dono.id, id, dono.livro_id)),
      tocar(String(dono.livro_id)),
    ]);
    return c.json({ ok: true });
  });

  app.get("/api/capitulos/:id", async (c) => c.json(await linhaDe(c, "capitulos")));
  app.put("/api/capitulos/:id/texto", async (c) => {
    const dados = await corpo(c);
    if (typeof dados.texto !== "string") throw new Recusa("Texto inválido.");
    if (dados.texto.length > LIMITE_DO_CAPITULO) throw new Recusa("Este capítulo ficou grande demais. Divida em dois para continuar.");
    let documento: unknown;
    try {
      documento = JSON.parse(dados.texto);
    } catch {
      documento = null;
    }
    if (typeof documento !== "object" || documento === null || (documento as { type?: string }).type !== "doc") throw new Recusa("Texto inválido.");
    const palavras = contarPalavras(lerDocumento(dados.texto));
    for (let vez = 0; vez < 4; vez++) {
      const atual = (await linhaDe(c, "capitulos")) as { id: string; livro_id: string; texto: string; palavras: number; revisao: number };
      if (dados.texto === atual.texto) return c.json({ revisao: atual.revisao, palavras: atual.palavras, conflito: false });
      const conflito = dados.base !== atual.revisao;
      const comandos: Comando[] = [];
      if (atual.palavras > 0) {
        const ultima = await um<{ criado_em: string; igual: number }>(db, "SELECT criado_em, texto = ? AS igual FROM versoes WHERE capitulo_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT 1", atual.texto, atual.id);
        const velha = !ultima || Date.now() - Date.parse(ultima.criado_em) > INTERVALO_DE_VERSAO;
        const encolheu = palavras < atual.palavras * 0.7 && atual.palavras - palavras > 10;
        if ((velha || encolheu || palavras === 0 || conflito || dados.guardar === true) && !ultima?.igual) {
          comandos.push(
            sql("INSERT INTO versoes (id, livro_id, capitulo_id, texto, palavras, criado_em) SELECT ?, livro_id, id, texto, palavras, ? FROM capitulos WHERE id = ? AND revisao = ?", novoId(), agora(), atual.id, atual.revisao),
            sql("DELETE FROM versoes WHERE capitulo_id = ? AND id NOT IN (SELECT id FROM versoes WHERE capitulo_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT ?)", atual.id, atual.id, VERSOES_GUARDADAS),
          );
        }
      }
      comandos.push(tocar(atual.livro_id), sql("UPDATE capitulos SET texto = ?, palavras = ?, revisao = revisao + 1 WHERE id = ? AND revisao = ?", dados.texto, palavras, atual.id, atual.revisao));
      if ((await db.gravar(comandos)).at(-1)) return c.json({ revisao: atual.revisao + 1, palavras, conflito });
    }
    throw new Error("Capítulo em disputa");
  });
  app.get("/api/capitulos/:id/versoes", async (c) => c.json(await listar(db, "SELECT id, palavras, criado_em FROM versoes WHERE capitulo_id = ? ORDER BY criado_em DESC, rowid DESC", (await linhaDe(c, "capitulos")).id)));
  app.get("/api/versoes/:id", async (c) => c.json(await linhaDe(c, "versoes")));

  type Mapa = { id: string; livro_id: string; lugar_id: string | null; dados: string; revisao: number };
  const mapaDe = async (c: C) => {
    const livro_id = await livroDe(c);
    const lugar = c.req.param("lugar") === "mundo" ? null : c.req.param("lugar")!;
    if (lugar && !(await um(db, "SELECT id FROM lugares WHERE id = ? AND livro_id = ?", lugar, livro_id))) throw sumiu();
    const ler = () => (lugar ? um<Mapa>(db, "SELECT * FROM mapas WHERE lugar_id = ?", lugar) : um<Mapa>(db, "SELECT * FROM mapas WHERE livro_id = ? AND lugar_id IS NULL", livro_id));
    return { livro_id, lugar, ler };
  };
  app.get("/api/livros/:id/mapas/:lugar", async (c) => {
    const mapa = await (await mapaDe(c)).ler();
    return c.json({ dados: mapa?.dados ?? "", revisao: mapa?.revisao ?? 0 });
  });
  app.put("/api/livros/:id/mapas/:lugar", async (c) => {
    const { livro_id, lugar, ler } = await mapaDe(c);
    const pedido = await corpo(c);
    if (typeof pedido.dados !== "string" || pedido.dados.length > LIMITE_DO_MAPA || !abrirTerreno(pedido.dados)) throw new Recusa("Este mapa está incompleto e não foi salvo.");
    for (let vez = 0; vez < 4; vez++) {
      const atual = await ler();
      if (!atual) {
        if ((await db.gravar([sql("INSERT OR IGNORE INTO mapas (id, livro_id, lugar_id, dados) VALUES (?, ?, ?, ?)", novoId(), livro_id, lugar, pedido.dados), tocar(livro_id)]))[0]) return c.json({ revisao: 1, conflito: false });
        continue;
      }
      if (atual.dados === pedido.dados) return c.json({ revisao: atual.revisao, conflito: false });
      const conflito = pedido.base !== atual.revisao;
      const ultima = await um<{ criado_em: string; igual: number }>(db, "SELECT criado_em, dados = ? AS igual FROM mapa_versoes WHERE mapa_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT 1", atual.dados, atual.id);
      const comandos: Comando[] = [];
      if ((conflito || pedido.guardar === true || !ultima || Date.now() - Date.parse(ultima.criado_em) > INTERVALO_DE_VERSAO) && !ultima?.igual) {
        comandos.push(
          sql("INSERT INTO mapa_versoes (id, livro_id, mapa_id, dados, criado_em) SELECT ?, livro_id, id, dados, ? FROM mapas WHERE id = ? AND revisao = ?", novoId(), agora(), atual.id, atual.revisao),
          sql("DELETE FROM mapa_versoes WHERE mapa_id = ? AND id NOT IN (SELECT id FROM mapa_versoes WHERE mapa_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT ?)", atual.id, atual.id, VERSOES_DO_MAPA),
        );
      }
      comandos.push(tocar(livro_id), sql("UPDATE mapas SET dados = ?, revisao = revisao + 1 WHERE id = ? AND revisao = ?", pedido.dados, atual.id, atual.revisao));
      if ((await db.gravar(comandos)).at(-1)) return c.json({ revisao: atual.revisao + 1, conflito });
    }
    throw new Error("Mapa em disputa");
  });
  app.delete("/api/livros/:id/mapas/:lugar", async (c) => {
    const { livro_id, lugar, ler } = await mapaDe(c);
    if (!lugar || !(await ler())) throw new Recusa("Este mapa não existe mais.", 404);
    const dono = (await um<{ no_mapa_id: string | null; mapa_x: number | null; mapa_y: number | null }>(db, "SELECT no_mapa_id, mapa_x, mapa_y FROM lugares WHERE id = ?", lugar))!;
    const dentro = await listar<{ id: string }>(db, "SELECT id FROM lugares WHERE no_mapa_id = ? ORDER BY ordem, id", lugar);
    const perto = (centro: number | null, desvio: number) => (centro === null ? null : Math.max(-9, Math.min(9, centro + desvio)));
    await db.gravar([
      ...dentro.map((l, i) => sql("UPDATE lugares SET no_mapa_id = ?, mapa_x = ?, mapa_y = ? WHERE id = ?", dono.no_mapa_id, perto(dono.mapa_x, Math.cos(i * 2.4) * (0.8 + i * 0.12)), perto(dono.mapa_y, Math.sin(i * 2.4) * (0.8 + i * 0.12)), l.id)),
      sql("DELETE FROM mapas WHERE lugar_id = ?", lugar),
      tocar(livro_id),
    ]);
    return c.json({ ok: true });
  });
  app.get("/api/livros/:id/mapas/:lugar/versoes", async (c) => {
    const mapa = await (await mapaDe(c)).ler();
    return c.json(mapa ? await listar(db, "SELECT id, dados, criado_em FROM mapa_versoes WHERE mapa_id = ? ORDER BY criado_em DESC, rowid DESC", mapa.id) : []);
  });

  const NO_LIXO = "l.dono_id = ? AND l.apagado_em IS NOT NULL";
  const CAPITULO_NO_LIXO = "FROM capitulos c JOIN livros l ON l.id = c.livro_id WHERE l.dono_id = ? AND l.apagado_em IS NULL AND c.apagado_em IS NOT NULL";
  app.get("/api/apagados", async (c) => {
    await limparApagados(db);
    const [livros, capitulos] = await db.consultar([
      sql(`SELECT l.id, l.titulo, l.autor, l.capa_id, l.titulo_na_capa, l.capa_desenho, l.capa_cor, l.apagado_em, (SELECT COUNT(*) FROM capitulos c WHERE c.livro_id = l.id AND c.apagado_em IS NULL) AS capitulos FROM livros l WHERE ${NO_LIXO} ORDER BY l.apagado_em DESC`, c.get("dono")),
      sql(`SELECT c.id, c.titulo, c.palavras, c.apagado_em, l.id AS livro_id, l.titulo AS livro, l.autor, l.capa_id, l.titulo_na_capa, l.capa_desenho, l.capa_cor ${CAPITULO_NO_LIXO} ORDER BY c.apagado_em DESC`, c.get("dono")),
    ]);
    return c.json({ livros, capitulos });
  });
  const noLixo = async (c: C) => {
    const tipo = c.req.param("tipo");
    if (tipo !== "livros" && tipo !== "capitulos") throw new Recusa("Pedido inválido.", 404);
    const id = c.req.param("id") ?? "";
    const linha = tipo === "livros" ? await um(db, `SELECT l.id, l.id AS livro_id FROM livros l WHERE ${NO_LIXO} AND l.id = ?`, c.get("dono"), id) : await um(db, `SELECT c.id, c.livro_id ${CAPITULO_NO_LIXO} AND c.id = ?`, c.get("dono"), id);
    if (!linha) throw sumiu();
    return { tipo, id: String(linha.id), livro: String(linha.livro_id) };
  };
  app.post("/api/apagados/:tipo/:id/recuperar", async (c) => {
    const { tipo, id, livro } = await noLixo(c);
    await db.gravar([tipo === "livros" ? sql("UPDATE livros SET apagado_em = NULL WHERE id = ?", id) : sql("UPDATE capitulos SET apagado_em = NULL, ordem = ? WHERE id = ?", await proximaOrdem(db, "capitulos", livro), id), tocar(livro)]);
    return c.json({ livro });
  });
  app.delete("/api/apagados/:tipo/:id", async (c) => {
    const { tipo, id } = await noLixo(c);
    await db.gravar([sql(`DELETE FROM ${tipo} WHERE id = ?`, id)]);
    return c.json({ ok: true });
  });

  app.post("/api/copias/arquivo", async (c) => c.json(await restaurarLivro(db, c.get("dono"), await corpo(c), "cópia"), 201));
  if (copias) {
    app.get("/api/copias", (c) => c.json(copias.listar()));
    app.get("/api/copias/dias/:arquivo", async (c) => c.json(await copias.livrosDoDia(c.req.param("arquivo"))));
    app.post("/api/copias/dias/:arquivo/restaurar", async (c) => c.json({ id: await copias.restaurarDoDia(c.req.param("arquivo"), String((await corpo(c)).livro_id)) }, 201));
    app.post("/api/copias/apagados/restaurar", async (c) => c.json({ id: await copias.restaurarApagado(String((await corpo(c)).arquivo)) }, 201));
  }

  app.patch("/api/itens/:tabela/:id", async (c) => {
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const linha = await linhaDe(c, tabela);
    const livro_id = String(linha.livro_id);
    const mudancas = await validar(tabela, livro_id, await corpo(c));
    if (tabela === "lugares" && mudancas.pai_id) {
      const pais = new Map((await listar<{ id: string; pai_id: string | null }>(db, "SELECT id, pai_id FROM lugares WHERE livro_id = ?", livro_id)).map((l) => [l.id, l.pai_id]));
      if (ficaEmCirculo(pais, String(linha.id), String(mudancas.pai_id))) throw new Recusa("Um lugar não pode ficar dentro dele mesmo.");
    }
    if (tabela === "relacoes") {
      const { a_id, b_id } = { ...linha, ...mudancas };
      if (!a_id || !b_id || a_id === b_id) throw new Recusa("Escolha outra pessoa para ligar.");
    }
    if (tabela === "perguntas" && mudancas.etapa_id === null) throw new Recusa("Escolha a etapa da pergunta.");
    const trocou = "imagem_id" in mudancas && mudancas.imagem_id !== linha.imagem_id;
    await db.gravar([...mudar(tabela, String(linha.id), mudancas), tocar(livro_id), ...(trocou ? soltarImagem(linha.imagem_id) : [])]);
    return c.json({ ok: true });
  });
  app.delete("/api/itens/:tabela/:id", async (c) => {
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const linha = await linhaDe(c, tabela);
    const comandos =
      tabela === "capitulos" && (Number(linha.palavras) > 0 || (await um(db, "SELECT id FROM versoes WHERE capitulo_id = ? LIMIT 1", linha.id)))
        ? [sql("UPDATE capitulos SET apagado_em = ? WHERE id = ?", agora(), linha.id)]
        : [
            ...(tabela === "lugares" ? [sql("UPDATE lugares SET pai_id = ? WHERE pai_id = ?", linha.pai_id, linha.id), sql("UPDATE lugares SET no_mapa_id = NULL, mapa_x = NULL, mapa_y = NULL WHERE no_mapa_id = ?", linha.id)] : []),
            sql("UPDATE ideias SET virou_tipo = NULL, virou_id = NULL WHERE virou_id = ?", linha.id),
            sql(`DELETE FROM ${tabela} WHERE id = ?`, linha.id),
            ...soltarImagem(linha.imagem_id),
          ];
    await db.gravar([...comandos, tocar(String(linha.livro_id))]);
    return c.json({ ok: true });
  });

  app.all("/api/*", (c) => c.json({ erro: "Pedido inválido." }, 404));
  return app;
}
