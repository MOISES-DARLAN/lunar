import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import type { Banco, Comando, Linha } from "./banco.ts";

const MIGRACOES = fileURLToPath(new URL("../migrations/", import.meta.url));

export class Sqlite implements Banco {
  bruto: DatabaseSync;

  constructor(bruto: DatabaseSync) {
    this.bruto = bruto;
  }

  async consultar(comandos: Comando[]): Promise<Linha[][]> {
    return comandos.map((c) => this.bruto.prepare(c.sql).all(...c.valores).map((l) => ({ ...l }) as Linha));
  }

  async gravar(comandos: Comando[]): Promise<number[]> {
    return transacao(this.bruto, () => comandos.map((c) => Number(this.bruto.prepare(c.sql).run(...c.valores).changes)));
  }

  fechar(): void {
    this.bruto.close();
  }
}

function transacao<T>(db: DatabaseSync, acao: () => T): T {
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

export function abrirSqlite(arquivo: string): Sqlite {
  mkdirSync(dirname(arquivo), { recursive: true });
  const existia = existsSync(arquivo);
  const db = new DatabaseSync(arquivo);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;");
  const atual = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  const arquivos = readdirSync(MIGRACOES).filter((a) => a.endsWith(".sql")).sort();
  if (atual > arquivos.length) throw new Error("Este livro foi aberto em uma versão mais nova da Lunar. Atualize a Lunar.");
  if (existia && atual > 0 && atual < arquivos.length) {
    db.prepare("VACUUM INTO ?").run(join(dirname(arquivo), `antes-da-versao-${arquivos.length}-${Date.now()}.db`));
  }
  for (let i = atual; i < arquivos.length; i++) {
    transacao(db, () => {
      db.exec(readFileSync(join(MIGRACOES, arquivos[i]), "utf8"));
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
  return new Sqlite(db);
}
