import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

export type Banco = DatabaseSync;
export type Linha = Record<string, string | number | null>;

const MIGRACOES = fileURLToPath(new URL("../migrations/", import.meta.url));

export function abrirBanco(arquivo: string): Banco {
  mkdirSync(dirname(arquivo), { recursive: true });
  const existia = existsSync(arquivo);
  const db = new DatabaseSync(arquivo);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;");
  const atual = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  const arquivos = readdirSync(MIGRACOES).filter((a) => a.endsWith(".sql")).sort();
  if (atual > arquivos.length) throw new Error("Este livro foi aberto em uma versão mais nova da Lunar. Atualize a Lunar.");
  if (existia && atual > 0 && atual < arquivos.length) {
    const antes = join(dirname(arquivo), `antes-da-versao-${arquivos.length}-${Date.now()}.db`);
    db.prepare("VACUUM INTO ?").run(antes);
  }
  for (let i = atual; i < arquivos.length; i++) {
    transacao(db, () => {
      db.exec(readFileSync(join(MIGRACOES, arquivos[i]), "utf8"));
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
  return db;
}

export function transacao<T>(db: Banco, acao: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const saida = acao();
    db.exec("COMMIT");
    return saida;
  } catch (erro) {
    db.exec("ROLLBACK");
    throw erro;
  }
}

export function inserir(db: Banco, tabela: string, linha: Linha): void {
  const colunas = Object.keys(linha);
  db.prepare(`INSERT INTO ${tabela} (${colunas.join(", ")}) VALUES (${colunas.map(() => "?").join(", ")})`).run(...Object.values(linha));
}

export function listar<T = Linha>(db: Banco, sql: string, ...valores: (string | number | null)[]): T[] {
  return db.prepare(sql).all(...valores).map((l) => ({ ...l })) as T[];
}

export function um<T = Linha>(db: Banco, sql: string, ...valores: (string | number | null)[]): T | undefined {
  const linha = db.prepare(sql).get(...valores);
  return linha ? ({ ...linha } as T) : undefined;
}

export function proximaOrdem(db: Banco, tabela: string, livroId: string): number {
  return um<{ n: number }>(db, `SELECT COALESCE(MAX(ordem), 0) + 1 AS n FROM ${tabela} WHERE livro_id = ?`, livroId)!.n;
}

export const agora = () => new Date().toISOString();
export const novoId = () => crypto.randomUUID();

export class Recusa extends Error {
  status: 400 | 404 | 409;
  constructor(mensagem: string, status: 400 | 404 | 409 = 400) {
    super(mensagem);
    this.status = status;
  }
}
