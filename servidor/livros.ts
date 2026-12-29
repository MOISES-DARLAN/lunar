import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { JORNADA, PAPEIS } from "../compartilhado/jornada.ts";
import type { Dados } from "../compartilhado/tipos.ts";
import type { Banco, Linha } from "./banco.ts";
import { Recusa, agora, inserir, listar, novoId, transacao, um } from "./banco.ts";

export const TABELAS_DO_LIVRO = [
  "imagens", "ideias", "papeis", "personagens", "relacoes", "lugares", "etapas", "perguntas", "capitulos", "versoes",
  "personagem_lugar", "etapa_personagem", "etapa_lugar", "capitulo_etapa",
] as const;

const NOME_DE_IMAGEM = /^[0-9a-f-]{36}\.jpg$/;

export function ehJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 100 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export function guardarImagem(pasta: string, bytes: Uint8Array): string {
  if (!ehJpeg(bytes)) throw new Recusa("Não consegui ler essa imagem. Tente um arquivo JPG ou PNG.");
  mkdirSync(join(pasta, "imagens"), { recursive: true });
  const arquivo = `${novoId()}.jpg`;
  writeFileSync(join(pasta, "imagens", arquivo), bytes);
  return arquivo;
}

export function criarLivro(db: Banco, titulo: string): string {
  const id = novoId();
  transacao(db, () => {
    inserir(db, "livros", { id, titulo: titulo.trim() || "Livro sem título", criado_em: agora(), atualizado_em: agora() });
    PAPEIS.forEach(([nome, chave], i) => inserir(db, "papeis", { id: novoId(), livro_id: id, nome, chave, ordem: i + 1 }));
    let ordem = 0;
    JORNADA.forEach((modelo, i) => {
      const etapa = novoId();
      inserir(db, "etapas", { id: etapa, livro_id: id, ato: modelo.ato, nome: modelo.nome, explica: modelo.explica, altura: modelo.altura, ordem: i + 1 });
      for (const texto of modelo.perguntas) inserir(db, "perguntas", { id: novoId(), livro_id: id, etapa_id: etapa, texto, ordem: ++ordem });
    });
  });
  return id;
}

export function comecar(db: Banco, livroId: string, r: { mundo: string; nome: string; quem: string; quer: string; obstaculo: string }): void {
  transacao(db, () => {
    if (r.mundo) {
      inserir(db, "lugares", { id: novoId(), livro_id: livroId, nome: "Mundo da história", descricao: r.mundo, ordem: 1 });
    }
    if (r.nome || r.quem || r.quer) {
      const heroi = novoId();
      const papel = um<{ id: string }>(db, "SELECT id FROM papeis WHERE livro_id = ? AND chave = 'heroi'", livroId);
      inserir(db, "personagens", { id: heroi, livro_id: livroId, nome: r.nome || "Sem nome", papel_id: papel?.id ?? null, quem: r.quem, quer: r.quer, ordem: 1 });
      db.prepare("INSERT INTO etapa_personagem (livro_id, etapa_id, personagem_id) SELECT livro_id, id, ? FROM etapas WHERE livro_id = ?").run(heroi, livroId);
    }
    if (r.obstaculo) db.prepare("UPDATE etapas SET notas = ? WHERE livro_id = ? AND nome = 'Provação'").run(r.obstaculo, livroId);
  });
}

export function lerTudo(db: Banco, livroId: string): Dados {
  const livro = um(db, "SELECT * FROM livros WHERE id = ?", livroId);
  if (!livro) throw new Recusa("Este livro não existe mais.", 404);
  const de = (tabela: string, colunas = "*", ordem = "ordem, id") => listar(db, `SELECT ${colunas} FROM ${tabela} WHERE livro_id = ? ORDER BY ${ordem}`, livroId);
  const ultima = um<{ id: string; criado_em: string; registro: string; desfeita: number }>(db, "SELECT * FROM importacoes WHERE livro_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT 1", livroId);
  return {
    livro,
    ideias: de("ideias", "*", "ordem DESC, id"),
    papeis: de("papeis"),
    personagens: de("personagens"),
    relacoes: de("relacoes"),
    lugares: de("lugares"),
    etapas: de("etapas", "*", "ato, ordem, id"),
    perguntas: de("perguntas"),
    capitulos: de("capitulos", "id, titulo, palavras, pronto, revisao, ordem"),
    personagem_lugar: de("personagem_lugar", "*", "rowid"),
    etapa_personagem: de("etapa_personagem", "*", "rowid"),
    etapa_lugar: de("etapa_lugar", "*", "rowid"),
    capitulo_etapa: de("capitulo_etapa", "*", "rowid"),
    desfazer: ultima && !ultima.desfeita ? { id: ultima.id, criado_em: ultima.criado_em, itens: JSON.parse(ultima.registro).quantos } : null,
  } as unknown as Dados;
}

export type Pacote = { lunar_livro: 1; exportado_em: string; livro: Linha; tabelas: Record<string, Linha[]> };

export function exportarLivro(db: Banco, livroId: string, pastaDasImagens: string | null): Pacote {
  const livro = um(db, "SELECT * FROM livros WHERE id = ?", livroId);
  if (!livro) throw new Recusa("Este livro não existe mais.", 404);
  const tabelas: Record<string, Linha[]> = {};
  for (const tabela of TABELAS_DO_LIVRO) tabelas[tabela] = listar(db, `SELECT * FROM ${tabela} WHERE livro_id = ? ORDER BY rowid`, livroId);
  if (pastaDasImagens) {
    tabelas.imagens = tabelas.imagens.map((imagem) => {
      const caminho = join(pastaDasImagens, "imagens", String(imagem.arquivo));
      return existsSync(caminho) ? { ...imagem, dados: readFileSync(caminho).toString("base64") } : imagem;
    });
  }
  return { lunar_livro: 1, exportado_em: agora(), livro, tabelas };
}

export function restaurarLivro(db: Banco, pasta: string, pacote: unknown): string {
  const p = pacote as Pacote;
  const erro = new Recusa("Este arquivo não é uma cópia de livro da Lunar, ou está incompleto.");
  if (!p || p.lunar_livro !== 1 || typeof p.livro?.id !== "string" || typeof p.tabelas !== "object" || p.tabelas === null) throw erro;
  const linhas = TABELAS_DO_LIVRO.map((tabela) => [tabela, p.tabelas[tabela] ?? []] as const);
  if (linhas.some(([, l]) => !Array.isArray(l) || l.some((x) => typeof x !== "object" || x === null))) throw erro;
  const ids = new Map<string, string>([[p.livro.id, novoId()]]);
  for (const [, l] of linhas) for (const linha of l) if (typeof linha.id === "string") ids.set(linha.id, novoId());
  const trocar = (tabela: string, linha: Linha): Linha => {
    const colunas = listar<{ name: string }>(db, `PRAGMA table_info(${tabela})`).map((c) => c.name);
    const saida: Linha = {};
    for (const coluna of colunas) {
      const valor = linha[coluna];
      if (valor === undefined) continue;
      if (valor !== null && typeof valor !== "string" && typeof valor !== "number") throw erro;
      saida[coluna] = (coluna === "id" || coluna.endsWith("_id")) && typeof valor === "string" ? (ids.get(valor) ?? valor) : valor;
    }
    return saida;
  };
  const novo = ids.get(p.livro.id)!;
  try {
    transacao(db, () => {
      db.exec("PRAGMA defer_foreign_keys = ON");
      inserir(db, "livros", { ...trocar("livros", p.livro), id: novo, atualizado_em: agora() });
      for (const [tabela, l] of linhas) {
        for (const original of l) {
          const linha: Linha = { ...trocar(tabela, original), livro_id: novo };
          if (tabela === "imagens") {
            if (typeof original.dados === "string") linha.arquivo = guardarImagem(pasta, Buffer.from(original.dados, "base64"));
            else if (!NOME_DE_IMAGEM.test(String(linha.arquivo))) throw erro;
          }
          inserir(db, tabela, linha);
        }
      }
    });
  } catch (motivo) {
    if (motivo instanceof Recusa) throw motivo;
    throw erro;
  }
  return novo;
}
