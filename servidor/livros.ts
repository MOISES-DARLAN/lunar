import type { Cor, Desenho } from "../compartilhado/capas.ts";
import { ehCor, ehDesenho } from "../compartilhado/capas.ts";
import { JORNADA, PAPEIS } from "../compartilhado/jornada.ts";
import type { Dados } from "../compartilhado/tipos.ts";
import type { Banco, Comando, Linha } from "./banco.ts";
import { Recusa, agora, inserir, novoId, sql, um } from "./banco.ts";

export const DIAS_EM_APAGADOS = 30;

const COLUNAS = {
  livros: ["titulo", "autor", "dedicatoria", "sinopse", "sobre_autor", "titulo_na_capa", "capa_desenho", "capa_cor", "mapa_no_livro", "criado_em"],
  imagens: ["arquivo"],
  ideias: ["texto", "virou_tipo", "virou_id", "ordem"],
  papeis: ["nome", "chave", "ordem"],
  personagens: ["nome", "papel_id", "imagem_id", "quem", "aparencia", "personalidade", "quer", "teme", "segredo", "historia", "ordem"],
  relacoes: ["a_id", "b_id", "a_e", "b_e", "texto", "ordem"],
  lugares: ["nome", "descricao", "imagem_id", "mapa_x", "mapa_y", "mapa_tipo", "no_mapa_id", "ordem"],
  mapas: ["lugar_id", "dados", "revisao"],
  mapa_versoes: ["mapa_id", "dados", "criado_em"],
  etapas: ["ato", "nome", "explica", "notas", "altura", "pulada", "ordem"],
  perguntas: ["etapa_id", "texto", "resposta", "ordem"],
  capitulos: ["titulo", "texto", "palavras", "pronto", "revisao", "ordem"],
  versoes: ["capitulo_id", "texto", "palavras", "criado_em"],
  personagem_lugar: ["lugar_id", "personagem_id"],
  etapa_personagem: ["etapa_id", "personagem_id"],
  etapa_lugar: ["etapa_id", "lugar_id"],
  capitulo_etapa: ["capitulo_id", "etapa_id"],
} as const;
type Copiada = Exclude<keyof typeof COLUNAS, "livros">;
const COPIADAS = Object.keys(COLUNAS).filter((t) => t !== "livros") as Copiada[];
const LIGACOES: Copiada[] = ["personagem_lugar", "etapa_personagem", "etapa_lugar", "capitulo_etapa"];

export type Escolha = { titulo?: unknown; capa_desenho?: unknown; capa_cor?: unknown };

export function livroNovo(dono: string, escolha: Escolha): { id: string; comandos: Comando[]; papeis: Map<string, string>; etapas: Map<string, { id: string; perguntas: string[] }> } {
  const id = novoId();
  const titulo = typeof escolha.titulo === "string" ? escolha.titulo.trim().slice(0, 300) : "";
  const desenho: Desenho = ehDesenho(escolha.capa_desenho) ? escolha.capa_desenho : "mar";
  const cor: Cor = ehCor(escolha.capa_cor) ? escolha.capa_cor : "lilas";
  const comandos = [inserir("livros", { id, dono_id: dono, titulo: titulo || "Livro sem título", capa_desenho: desenho, capa_cor: cor, criado_em: agora(), atualizado_em: agora() })];
  const papeis = new Map<string, string>();
  PAPEIS.forEach(([nome, chave], i) => {
    papeis.set(chave, novoId());
    comandos.push(inserir("papeis", { id: papeis.get(chave)!, livro_id: id, nome, chave, ordem: i + 1 }));
  });
  const etapas = new Map<string, { id: string; perguntas: string[] }>();
  let ordem = 0;
  JORNADA.forEach((modelo, i) => {
    const etapa = { id: novoId(), perguntas: modelo.perguntas.map(() => novoId()) };
    etapas.set(modelo.nome, etapa);
    comandos.push(inserir("etapas", { id: etapa.id, livro_id: id, ato: modelo.ato, nome: modelo.nome, explica: modelo.explica, altura: modelo.altura, ordem: i + 1 }));
    modelo.perguntas.forEach((texto, j) => comandos.push(inserir("perguntas", { id: etapa.perguntas[j], livro_id: id, etapa_id: etapa.id, texto, ordem: ++ordem })));
  });
  return { id, comandos, papeis, etapas };
}

export async function comecar(db: Banco, livroId: string, r: { mundo: string; nome: string; quem: string; quer: string; obstaculo: string }): Promise<void> {
  const comandos: Comando[] = [];
  if (r.mundo) comandos.push(inserir("lugares", { id: novoId(), livro_id: livroId, nome: "Mundo da história", descricao: r.mundo, ordem: 1 }));
  if (r.nome || r.quem || r.quer) {
    const heroi = novoId();
    const papel = await um<{ id: string }>(db, "SELECT id FROM papeis WHERE livro_id = ? AND chave = 'heroi'", livroId);
    comandos.push(
      inserir("personagens", { id: heroi, livro_id: livroId, nome: r.nome || "Sem nome", papel_id: papel?.id ?? null, quem: r.quem, quer: r.quer, ordem: 1 }),
      sql("INSERT INTO etapa_personagem (livro_id, etapa_id, personagem_id) SELECT livro_id, id, ? FROM etapas WHERE livro_id = ?", heroi, livroId),
    );
  }
  if (r.obstaculo) comandos.push(sql("UPDATE etapas SET notas = ? WHERE livro_id = ? AND nome = 'Provação'", r.obstaculo, livroId));
  if (comandos.length) await db.gravar(comandos);
}

export async function lerTudo(db: Banco, livroId: string, dono?: string): Promise<Dados> {
  const de = (tabela: string, ordem: string, colunas = "*", filtro = "") => sql(`SELECT ${colunas} FROM ${tabela} WHERE livro_id = ?${filtro} ORDER BY ${ordem}`, livroId);
  const [livros, ideias, papeis, personagens, relacoes, lugares, etapas, perguntas, capitulos, personagem_lugar, etapa_personagem, etapa_lugar, capitulo_etapa, mapas, importacoes] = await db.consultar([
    sql("SELECT * FROM livros WHERE id = ?", livroId),
    de("ideias", "ordem DESC, id"),
    de("papeis", "ordem, id"),
    de("personagens", "ordem, id"),
    de("relacoes", "ordem, id"),
    de("lugares", "ordem, id"),
    de("etapas", "ato, ordem, id"),
    de("perguntas", "ordem, id"),
    de("capitulos", "ordem, id", "id, titulo, palavras, pronto, revisao, ordem", " AND apagado_em IS NULL"),
    de("personagem_lugar", "rowid"),
    de("etapa_personagem", "rowid"),
    de("etapa_lugar", "rowid"),
    de("capitulo_etapa", "rowid", "*", " AND capitulo_id IN (SELECT id FROM capitulos WHERE apagado_em IS NULL)"),
    de("mapas", "rowid", "lugar_id, revisao"),
    sql("SELECT id, criado_em, desfeita, json_extract(registro, '$.quantos') AS itens FROM importacoes WHERE livro_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT 1", livroId),
  ]);
  if (!livros[0] || (dono !== undefined && (livros[0].dono_id !== dono || livros[0].apagado_em !== null))) throw new Recusa("Este livro não existe mais.", 404);
  const ultima = importacoes[0];
  return {
    livro: livros[0], ideias, papeis, personagens, relacoes, lugares, etapas, perguntas, capitulos, personagem_lugar, etapa_personagem, etapa_lugar, capitulo_etapa, mapas,
    desfazer: ultima && !ultima.desfeita ? { id: ultima.id, criado_em: ultima.criado_em, itens: ultima.itens } : null,
  } as unknown as Dados;
}

export type Pacote = { lunar_livro: 1; exportado_em: string; livro: Linha; tabelas: Record<string, Linha[]> };

export async function exportarLivro(db: Banco, livroId: string, existentes?: Map<string, Set<string>>): Promise<Pacote> {
  const antiga = existentes ? !existentes.get("capitulos")?.has("apagado_em") : false;
  const presentes = COPIADAS.filter((t) => !existentes || existentes.get(t)?.size);
  const vivos = "SELECT id FROM capitulos WHERE apagado_em IS NULL";
  const filtro = (t: Copiada) => (antiga ? "" : t === "capitulos" ? " AND apagado_em IS NULL" : t === "versoes" || t === "capitulo_etapa" ? ` AND capitulo_id IN (${vivos})` : "");
  const colunas = (t: Copiada) => [...(LIGACOES.includes(t) ? [] : ["id"]), ...COLUNAS[t], ...(t === "lugares" ? ["pai_id"] : [])].filter((k) => !existentes || existentes.get(t)?.has(k)).join(", ");
  const [livros, ...linhas] = await db.consultar([
    sql("SELECT * FROM livros WHERE id = ?", livroId),
    ...presentes.map((t) => sql(`SELECT ${colunas(t)} FROM ${t} WHERE livro_id = ?${filtro(t)} ORDER BY rowid`, livroId)),
  ]);
  if (!livros[0]) throw new Recusa("Este livro não existe mais.", 404);
  const { dono_id: _dono, apagado_em: _apagado, ...livro } = livros[0];
  return { lunar_livro: 1, exportado_em: agora(), livro, tabelas: Object.fromEntries(presentes.map((t, i) => [t, linhas[i]])) };
}

export async function restaurarLivro(db: Banco, dono: string, pacote: unknown, marca: string, nomeDaImagem: (arquivo: string) => string = () => ""): Promise<{ id: string; imagens: Record<string, string> }> {
  const p = pacote as Pacote;
  const erro = new Recusa("Este arquivo não é uma cópia de livro da Lunar, ou está incompleto.");
  if (!p || p.lunar_livro !== 1 || typeof p.livro?.id !== "string" || typeof p.tabelas !== "object" || p.tabelas === null) throw erro;
  const linhas = COPIADAS.map((tabela) => [tabela, p.tabelas[tabela] ?? []] as const);
  if (linhas.some(([, l]) => !Array.isArray(l) || l.length > 20_000 || l.some((x) => typeof x !== "object" || x === null))) throw erro;
  const id = novoId();
  const ids = new Map<string, string>();
  for (const [, l] of linhas) for (const linha of l) if (typeof linha.id === "string") ids.set(linha.id, novoId());
  const copiar = (tabela: keyof typeof COLUNAS, linha: Linha): Linha => {
    const saida: Linha = {};
    for (const coluna of COLUNAS[tabela]) {
      const valor = linha[coluna];
      if (valor === undefined) continue;
      if (valor !== null && typeof valor !== "string" && typeof valor !== "number") throw erro;
      saida[coluna] = coluna.endsWith("_id") && typeof valor === "string" ? (ids.get(valor) ?? (coluna === "virou_id" ? null : valor)) : valor;
    }
    return saida;
  };
  const novo = (velho: unknown) => (typeof velho === "string" ? (ids.get(velho) ?? null) : null);
  const livro = copiar("livros", p.livro);
  if (!ehDesenho(livro.capa_desenho)) livro.capa_desenho = "mar";
  if (!ehCor(livro.capa_cor)) livro.capa_cor = "petroleo";
  const titulo = String(livro.titulo ?? "").slice(0, 300) || "Livro sem título";
  const repetido = await um(db, "SELECT id FROM livros WHERE titulo = ? AND dono_id = ? AND apagado_em IS NULL", titulo, dono);
  const comandos = [inserir("livros", { criado_em: agora(), ...livro, id, dono_id: dono, titulo: repetido ? `${titulo} (${marca})` : titulo, atualizado_em: agora() })];
  const depois: Comando[] = [sql("UPDATE livros SET capa_id = ? WHERE id = ?", novo(p.livro.capa_id), id)];
  for (const [tabela, l] of linhas) {
    for (const original of l) {
      const linha: Linha = { ...copiar(tabela, original), livro_id: id };
      if (!LIGACOES.includes(tabela)) linha.id = novo(original.id);
      if (tabela === "imagens") linha.arquivo = nomeDaImagem(String(original.arquivo ?? ""));
      if (tabela === "lugares" && novo(original.pai_id)) depois.push(sql("UPDATE lugares SET pai_id = ? WHERE id = ?", novo(original.pai_id), linha.id));
      comandos.push(inserir(tabela, linha));
    }
  }
  if (typeof p.livro.mundo === "string" && p.livro.mundo && !p.tabelas.mapas?.length) comandos.push(inserir("mapas", { id: novoId(), livro_id: id, dados: p.livro.mundo }));
  try {
    await db.gravar([...comandos, ...depois]);
  } catch {
    throw erro;
  }
  return { id, imagens: Object.fromEntries((p.tabelas.imagens ?? []).map((i) => [String(i.id), ids.get(String(i.id))!])) };
}

export async function limparApagados(db: Banco): Promise<void> {
  const limite = new Date(Date.now() - DIAS_EM_APAGADOS * 864e5).toISOString();
  await db.gravar([sql("DELETE FROM capitulos WHERE apagado_em < ?", limite), sql("DELETE FROM livros WHERE apagado_em < ?", limite)]);
}
