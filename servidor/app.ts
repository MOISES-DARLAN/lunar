import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Hono } from "hono";
import type { Context } from "hono";
import { contarPalavras, lerDocumento } from "../compartilhado/texto.ts";
import { nomeDoArquivo } from "../compartilhado/nomes.ts";
import type { Banco, Linha } from "./banco.ts";
import { Recusa, agora, inserir, listar, novoId, proximaOrdem, transacao, um } from "./banco.ts";
import type { Copias } from "./copias.ts";
import { abrirExemplo } from "./exemplo.ts";
import { desfazerImportacao, ficaEmCirculo, importarDaIA } from "./ia.ts";
import { comecar, criarLivro, exportarLivro, guardarImagem, lerTudo } from "./livros.ts";

type Tipo = "texto" | "nome" | "sim_nao" | "ato" | `id:${string}`;
const IMAGEM: Tipo = "id:imagens";
const CAMPOS: Record<string, Record<string, Tipo>> = {
  livros: { titulo: "nome", autor: "texto", dedicatoria: "texto", sinopse: "texto", sobre_autor: "texto", titulo_na_capa: "sim_nao", capa_id: IMAGEM },
  ideias: { texto: "texto" },
  papeis: { nome: "nome" },
  personagens: { nome: "nome", papel_id: "id:papeis", imagem_id: IMAGEM, quem: "texto", aparencia: "texto", personalidade: "texto", quer: "texto", teme: "texto", segredo: "texto", historia: "texto" },
  relacoes: { a_id: "id:personagens", b_id: "id:personagens", a_e: "texto", b_e: "texto", texto: "texto" },
  lugares: { nome: "nome", descricao: "texto", pai_id: "id:lugares", imagem_id: IMAGEM },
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
const INTERVALO_DE_VERSAO = 10 * 60 * 1000;
const VERSOES_GUARDADAS = 60;

export function criarApp({ db, pasta, copias }: { db: Banco; pasta: string; copias: Copias }) {
  const app = new Hono();

  app.onError((erro, c) => {
    if (erro instanceof Recusa) return c.json({ erro: erro.message }, erro.status);
    console.error(erro);
    return c.json({ erro: "A Lunar não conseguiu concluir. Nada foi perdido; tente de novo." }, 500);
  });

  app.use("/api/*", async (c, proximo) => {
    const host = c.req.header("host") ?? new URL(c.req.url).host;
    const nome = host.replace(/:\d+$/, "");
    if (nome !== "localhost" && nome !== "127.0.0.1") return c.json({ erro: "Endereço não permitido." }, 403);
    if (c.req.header("sec-fetch-site") === "cross-site") return c.json({ erro: "Pedido não permitido." }, 403);
    if (c.req.method !== "GET") {
      const origem = c.req.header("origin");
      if (origem && (!URL.canParse(origem) || new URL(origem).host !== host)) return c.json({ erro: "Pedido não permitido." }, 403);
      copias.antesDeGravar();
    }
    await proximo();
    c.header("cache-control", c.res.headers.get("cache-control") ?? "no-store");
  });

  const corpo = async (c: Context): Promise<Record<string, unknown>> => {
    const dados = await c.req.json().catch(() => null);
    if (typeof dados !== "object" || dados === null) throw new Recusa("Pedido inválido.");
    return dados as Record<string, unknown>;
  };
  const linhaDe = (tabela: string, id: string): Linha => {
    const linha = um(db, `SELECT * FROM ${tabela} WHERE id = ?`, id);
    if (!linha) throw new Recusa("Este item não existe mais. Atualize a página.", 404);
    return linha;
  };
  const livroDe = (id: string) => String(linhaDe("livros", id).id);
  const tocar = (livroId: string) => db.prepare("UPDATE livros SET atualizado_em = ? WHERE id = ?").run(agora(), livroId);

  const validar = (tabela: string, livroId: string, dados: Record<string, unknown>): Linha => {
    const saida: Linha = {};
    for (const [campo, tipo] of Object.entries(CAMPOS[tabela])) {
      if (!(campo in dados)) continue;
      const valor = dados[campo];
      if (tipo === "texto" || tipo === "nome") {
        if (typeof valor !== "string") throw new Recusa("Texto inválido.");
        if (valor.length > LIMITE) throw new Recusa("Este texto é grande demais para este campo.");
        saida[campo] = valor;
      } else if (tipo === "sim_nao") saida[campo] = valor ? 1 : 0;
      else if (tipo === "ato") {
        if (valor !== 1 && valor !== 2 && valor !== 3) throw new Recusa("Parte da história inválida.");
        saida[campo] = valor;
      } else {
        if (valor !== null && (typeof valor !== "string" || !um(db, `SELECT id FROM ${tipo.slice(3)} WHERE id = ? AND livro_id = ?`, valor, livroId))) {
          throw new Recusa("O item escolhido não existe mais. Atualize a página.");
        }
        saida[campo] = valor as string | null;
      }
    }
    return saida;
  };

  app.get("/api/livros", (c) =>
    c.json(listar(db, `SELECT l.id, l.titulo, l.autor, l.capa_id, l.atualizado_em,
      (SELECT COUNT(*) FROM capitulos c WHERE c.livro_id = l.id) AS capitulos,
      (SELECT COALESCE(SUM(palavras), 0) FROM capitulos c WHERE c.livro_id = l.id) AS palavras
      FROM livros l ORDER BY l.atualizado_em DESC`)),
  );
  app.post("/api/livros", async (c) => {
    const dados = await corpo(c);
    return c.json({ id: criarLivro(db, typeof dados.titulo === "string" ? dados.titulo.slice(0, 300) : "") }, 201);
  });
  app.post("/api/livros/exemplo", (c) => {
    const id = abrirExemplo(db);
    return c.json({ id, etapa: um(db, "SELECT id FROM etapas WHERE livro_id = ? AND nome = 'Mentor'", id)?.id ?? null }, 201);
  });
  app.get("/api/livros/:id", (c) => c.json(lerTudo(db, c.req.param("id"))));
  app.patch("/api/livros/:id", async (c) => {
    const id = livroDe(c.req.param("id"));
    const mudancas = validar("livros", id, await corpo(c));
    for (const [campo, valor] of Object.entries(mudancas)) db.prepare(`UPDATE livros SET ${campo} = ? WHERE id = ?`).run(valor, id);
    tocar(id);
    return c.json({ ok: true });
  });
  app.delete("/api/livros/:id", (c) => {
    const id = livroDe(c.req.param("id"));
    copias.guardarApagado(id, "livro apagado");
    db.prepare("DELETE FROM livros WHERE id = ?").run(id);
    return c.json({ ok: true });
  });
  app.post("/api/livros/:id/comecar", async (c) => {
    const id = livroDe(c.req.param("id"));
    const dados = await corpo(c);
    const t = (k: string) => (typeof dados[k] === "string" ? (dados[k] as string).trim().slice(0, LIMITE) : "");
    comecar(db, id, { mundo: t("mundo"), nome: t("nome"), quem: t("quem"), quer: t("quer"), obstaculo: t("obstaculo") });
    return c.json({ ok: true });
  });
  app.get("/api/livros/:id/copia", (c) => {
    const pacote = exportarLivro(db, livroDe(c.req.param("id")), pasta);
    const nome = `${nomeDoArquivo(String(pacote.livro.titulo))}.lunar.json`;
    c.header("content-disposition", `attachment; filename="livro.lunar.json"; filename*=UTF-8''${encodeURIComponent(nome)}`);
    return c.json(pacote);
  });
  app.get("/api/livros/:id/textos", (c) => c.json(listar(db, "SELECT id, titulo, texto, ordem FROM capitulos WHERE livro_id = ? ORDER BY ordem, id", livroDe(c.req.param("id")))));
  app.post("/api/livros/:id/imagens", async (c) => {
    const livro_id = livroDe(c.req.param("id"));
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    if (bytes.length > 15_000_000) throw new Recusa("Essa imagem é grande demais.");
    const id = novoId();
    inserir(db, "imagens", { id, livro_id, arquivo: guardarImagem(pasta, bytes) });
    return c.json({ id }, 201);
  });
  app.get("/api/imagens/:id", (c) => {
    const caminho = join(pasta, "imagens", String(linhaDe("imagens", c.req.param("id")).arquivo));
    if (!existsSync(caminho)) throw new Recusa("Imagem não encontrada.", 404);
    return c.body(readFileSync(caminho), 200, { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable" });
  });

  app.post("/api/livros/:id/ia", async (c) => {
    const id = livroDe(c.req.param("id"));
    const dados = await corpo(c);
    const registro = importarDaIA(db, id, dados.acoes as never);
    tocar(id);
    return c.json({ quantos: registro.quantos }, 201);
  });
  app.post("/api/livros/:id/ia/:importacao/desfazer", (c) => c.json(desfazerImportacao(db, livroDe(c.req.param("id")), c.req.param("importacao"))));

  app.post("/api/livros/:id/novo/:tabela", async (c) => {
    const livro_id = livroDe(c.req.param("id"));
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const dados = await corpo(c);
    const linha = validar(tabela, livro_id, dados);
    if ("nome" in CAMPOS[tabela] && !String(linha.nome ?? "").trim()) throw new Recusa("Dê um nome antes de criar.");
    if (tabela === "etapas") linha.ato ??= 1;
    if (tabela === "relacoes") {
      if (!linha.a_id || !linha.b_id || linha.a_id === linha.b_id) throw new Recusa("Escolha outra pessoa para ligar.");
    }
    if (tabela === "perguntas" && (!linha.etapa_id || !String(linha.texto ?? "").trim())) throw new Recusa("Escreva a pergunta.");
    if (tabela === "ideias" && !String(linha.texto ?? "").trim()) throw new Recusa("Escreva a ideia.");
    const id = novoId();
    inserir(db, tabela, { id, livro_id, ...linha, ordem: proximaOrdem(db, tabela, livro_id) });
    tocar(livro_id);
    return c.json({ id }, 201);
  });
  app.post("/api/ideias/:id/transformar", async (c) => {
    const ideia = linhaDe("ideias", c.req.param("id"));
    const livro_id = String(ideia.livro_id);
    const { tipo, nome, etapa_id } = await corpo(c);
    if (ideia.virou_tipo) throw new Recusa("Esta ideia já foi usada.", 409);
    const id = transacao(db, () => {
      let destino: string;
      if (tipo === "etapa") {
        destino = String(etapa_id);
        const etapa = um<{ notas: string }>(db, "SELECT notas FROM etapas WHERE id = ? AND livro_id = ?", destino, livro_id);
        if (!etapa) throw new Recusa("Escolha a etapa do enredo.");
        db.prepare("UPDATE etapas SET notas = ? WHERE id = ?").run([etapa.notas.trim(), String(ideia.texto).trim()].filter(Boolean).join("\n"), destino);
      } else if (tipo === "personagem" || tipo === "lugar") {
        if (typeof nome !== "string" || !nome.trim()) throw new Recusa("Dê um nome antes de criar.");
        destino = novoId();
        const tabela = tipo === "personagem" ? "personagens" : "lugares";
        inserir(db, tabela, { id: destino, livro_id, nome: nome.trim(), [tipo === "personagem" ? "quem" : "descricao"]: ideia.texto, ordem: proximaOrdem(db, tabela, livro_id) });
      } else throw new Recusa("Escolha no que a ideia vai virar.");
      db.prepare("UPDATE ideias SET virou_tipo = ?, virou_id = ? WHERE id = ?").run(tipo, destino, ideia.id);
      return destino;
    });
    tocar(livro_id);
    return c.json({ id }, 201);
  });
  app.post("/api/etapas/:id/juntar", (c) => {
    const etapa = linhaDe("etapas", c.req.param("id"));
    const livro_id = String(etapa.livro_id);
    const todas = listar(db, "SELECT * FROM etapas WHERE livro_id = ? ORDER BY ato, ordem, id", livro_id);
    const seguinte = todas[todas.findIndex((e) => e.id === etapa.id) + 1];
    if (!seguinte) throw new Recusa("Esta é a última etapa. Não há outra depois dela para juntar.");
    const unir = (k: string) => [etapa[k], seguinte[k]].map((t) => String(t).trim()).filter(Boolean).join("\n");
    transacao(db, () => {
      db.prepare("UPDATE etapas SET nome = ?, explica = ?, notas = ?, pulada = 0 WHERE id = ?").run(`${etapa.nome} e ${seguinte.nome}`, unir("explica"), unir("notas"), etapa.id);
      db.prepare("UPDATE perguntas SET etapa_id = ? WHERE etapa_id = ?").run(etapa.id, seguinte.id);
      for (const tabela of ["etapa_personagem", "etapa_lugar", "capitulo_etapa"]) db.prepare(`UPDATE OR IGNORE ${tabela} SET etapa_id = ? WHERE etapa_id = ?`).run(etapa.id, seguinte.id);
      db.prepare("UPDATE ideias SET virou_id = ? WHERE virou_id = ?").run(etapa.id, seguinte.id);
      db.prepare("DELETE FROM etapas WHERE id = ?").run(seguinte.id);
    });
    tocar(livro_id);
    return c.json({ ok: true });
  });
  app.put("/api/livros/:id/ordem/:tabela", async (c) => {
    const livro_id = livroDe(c.req.param("id"));
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const { ids } = await corpo(c);
    if (!Array.isArray(ids)) throw new Recusa("Pedido inválido.");
    transacao(db, () => ids.forEach((id, i) => db.prepare(`UPDATE ${tabela} SET ordem = ? WHERE id = ? AND livro_id = ?`).run(i + 1, String(id), livro_id)));
    tocar(livro_id);
    return c.json({ ok: true });
  });
  app.put("/api/ligacoes/:nome/:id", async (c) => {
    const ligacao = LIGACOES[c.req.param("nome")];
    if (!ligacao) throw new Recusa("Pedido inválido.", 404);
    const [colunaDono, tabelaDono, coluna, tabela] = ligacao;
    const dono = linhaDe(tabelaDono, c.req.param("id"));
    const { ids } = await corpo(c);
    if (!Array.isArray(ids)) throw new Recusa("Pedido inválido.");
    transacao(db, () => {
      db.prepare(`DELETE FROM ${c.req.param("nome")} WHERE ${colunaDono} = ?`).run(dono.id);
      for (const id of new Set(ids.map(String))) {
        if (!um(db, `SELECT id FROM ${tabela} WHERE id = ? AND livro_id = ?`, id, dono.livro_id)) continue;
        inserir(db, c.req.param("nome"), { livro_id: dono.livro_id, [colunaDono]: dono.id, [coluna]: id });
      }
    });
    tocar(String(dono.livro_id));
    return c.json({ ok: true });
  });

  app.get("/api/capitulos/:id", (c) => c.json(linhaDe("capitulos", c.req.param("id"))));
  app.put("/api/capitulos/:id/texto", async (c) => {
    const atual = linhaDe("capitulos", c.req.param("id")) as { id: string; livro_id: string; texto: string; palavras: number; revisao: number };
    const dados = await corpo(c);
    if (typeof dados.texto !== "string" || dados.texto.length > 20_000_000) throw new Recusa("Texto inválido.");
    let documento: unknown;
    try {
      documento = JSON.parse(dados.texto);
    } catch {
      documento = null;
    }
    if (typeof documento !== "object" || documento === null || (documento as { type?: string }).type !== "doc") throw new Recusa("Texto inválido.");
    if (dados.texto === atual.texto) return c.json({ revisao: atual.revisao, palavras: atual.palavras, conflito: false });
    const palavras = contarPalavras(lerDocumento(dados.texto));
    const conflito = dados.base !== atual.revisao;
    transacao(db, () => {
      if (atual.palavras > 0) {
        const ultima = um<{ criado_em: string; texto: string }>(db, "SELECT criado_em, texto FROM versoes WHERE capitulo_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT 1", atual.id);
        const velha = !ultima || Date.now() - Date.parse(ultima.criado_em) > INTERVALO_DE_VERSAO;
        const encolheu = palavras < atual.palavras * 0.7 && atual.palavras - palavras > 10;
        if ((velha || encolheu || conflito || dados.guardar === true) && ultima?.texto !== atual.texto) {
          inserir(db, "versoes", { id: novoId(), livro_id: atual.livro_id, capitulo_id: atual.id, texto: atual.texto, palavras: atual.palavras, criado_em: agora() });
          db.prepare("DELETE FROM versoes WHERE capitulo_id = ? AND id NOT IN (SELECT id FROM versoes WHERE capitulo_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT ?)").run(atual.id, atual.id, VERSOES_GUARDADAS);
        }
      }
      db.prepare("UPDATE capitulos SET texto = ?, palavras = ?, revisao = revisao + 1 WHERE id = ?").run(dados.texto as string, palavras, atual.id);
      tocar(atual.livro_id);
    });
    return c.json({ revisao: atual.revisao + 1, palavras, conflito });
  });
  app.get("/api/capitulos/:id/versoes", (c) => c.json(listar(db, "SELECT id, palavras, criado_em FROM versoes WHERE capitulo_id = ? ORDER BY criado_em DESC, rowid DESC", c.req.param("id"))));
  app.get("/api/versoes/:id", (c) => c.json(linhaDe("versoes", c.req.param("id"))));

  app.get("/api/copias", (c) => c.json(copias.listar()));
  app.get("/api/copias/dias/:arquivo", (c) => c.json(copias.livrosDoDia(c.req.param("arquivo"))));
  app.post("/api/copias/dias/:arquivo/restaurar", async (c) => c.json({ id: copias.restaurarDoDia(c.req.param("arquivo"), String((await corpo(c)).livro_id)) }, 201));
  app.post("/api/copias/apagados/restaurar", async (c) => c.json({ id: copias.restaurarApagado(String((await corpo(c)).arquivo)) }, 201));
  app.post("/api/copias/arquivo", async (c) => c.json({ id: copias.trazer(await corpo(c), "cópia") }, 201));

  app.patch("/api/itens/:tabela/:id", async (c) => {
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const linha = linhaDe(tabela, c.req.param("id"));
    const mudancas = validar(tabela, String(linha.livro_id), await corpo(c));
    if (tabela === "lugares" && mudancas.pai_id && ficaEmCirculo(db, String(linha.id), String(mudancas.pai_id))) throw new Recusa("Um lugar não pode ficar dentro dele mesmo.");
    if (tabela === "relacoes") {
      const { a_id, b_id } = { ...linha, ...mudancas };
      if (!a_id || !b_id || a_id === b_id) throw new Recusa("Escolha outra pessoa para ligar.");
    }
    if (tabela === "perguntas" && mudancas.etapa_id === null) throw new Recusa("Escolha a etapa da pergunta.");
    transacao(db, () => {
      for (const [campo, valor] of Object.entries(mudancas)) db.prepare(`UPDATE ${tabela} SET ${campo} = ? WHERE id = ?`).run(valor, linha.id);
      tocar(String(linha.livro_id));
    });
    return c.json({ ok: true });
  });
  app.delete("/api/itens/:tabela/:id", (c) => {
    const tabela = c.req.param("tabela");
    if (!NOVAS.includes(tabela)) throw new Recusa("Pedido inválido.", 404);
    const linha = linhaDe(tabela, c.req.param("id"));
    if (tabela === "capitulos" && Number(linha.palavras) > 0) copias.guardarApagado(String(linha.livro_id), `antes de apagar ${nomeDoArquivo(String(linha.titulo) || "capítulo")}`);
    transacao(db, () => {
      if (tabela === "lugares") db.prepare("UPDATE lugares SET pai_id = ? WHERE pai_id = ?").run(linha.pai_id, linha.id);
      db.prepare("UPDATE ideias SET virou_tipo = NULL, virou_id = NULL WHERE virou_id = ?").run(linha.id);
      db.prepare(`DELETE FROM ${tabela} WHERE id = ?`).run(linha.id);
      tocar(String(linha.livro_id));
    });
    return c.json({ ok: true });
  });

  app.all("/api/*", (c) => c.json({ erro: "Pedido inválido." }, 404));
  return app;
}
