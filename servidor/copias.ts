import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Recusa, listar } from "./banco.ts";
import { exportarLivro, restaurarLivro } from "./livros.ts";
import { NOME_DE_IMAGEM } from "./pasta.ts";
import { Sqlite } from "./sqlite.ts";

const DIAS_GUARDADOS = 60;
const INTERVALO = 20 * 60 * 1000;
const COPIA_DIARIA = /^\d{4}-\d{2}-\d{2}\.db$/;
const APAGADO = /^[^\\/]+\.lunar\.json$/;

function dia(data: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`;
}

const imagemExistente = (arquivo: string) => (NOME_DE_IMAGEM.test(arquivo) ? arquivo : "");

export class Copias {
  db: Sqlite;
  pasta: string;
  relogio: () => Date;
  ultima = 0;

  constructor(db: Sqlite, pasta: string, relogio: () => Date = () => new Date()) {
    this.db = db;
    this.pasta = pasta;
    this.relogio = relogio;
    mkdirSync(join(pasta, "copias", "apagados"), { recursive: true });
  }

  private diarias(): string[] {
    return readdirSync(join(this.pasta, "copias")).filter((a) => COPIA_DIARIA.test(a)).sort();
  }

  private copiar(arquivo: string): void {
    const destino = join(this.pasta, "copias", arquivo);
    const provisorio = `${destino}.parcial`;
    rmSync(provisorio, { force: true });
    this.db.bruto.prepare("VACUUM INTO ?").run(provisorio);
    renameSync(provisorio, destino);
  }

  antesDeGravar(): void {
    const instante = this.relogio();
    const hoje = `${dia(instante)}.db`;
    const existentes = this.diarias();
    const novoDia = !existentes.includes(hoje);
    if (!novoDia && instante.getTime() - this.ultima < INTERVALO) return;
    try {
      if (novoDia && existentes.length > 0) this.copiar(existentes[existentes.length - 1]);
      this.copiar(hoje);
      this.ultima = instante.getTime();
      for (const velha of this.diarias().slice(0, -DIAS_GUARDADOS)) rmSync(join(this.pasta, "copias", velha), { force: true });
    } catch (erro) {
      console.error("Não foi possível fazer a cópia de segurança:", erro);
    }
  }

  listar() {
    const apagados = readdirSync(join(this.pasta, "copias", "apagados")).filter((a) => APAGADO.test(a)).sort().reverse();
    return {
      dias: this.diarias().reverse().map((arquivo) => ({ arquivo, dia: arquivo.slice(0, 10), alterada: statSync(join(this.pasta, "copias", arquivo)).mtime.toISOString() })),
      apagados: apagados.map((arquivo) => ({ arquivo, nome: arquivo.slice(20, -".lunar.json".length), dia: arquivo.slice(0, 10) })),
    };
  }

  private async abrir<T>(arquivo: string, acao: (copia: Sqlite) => Promise<T>): Promise<T> {
    const caminho = join(this.pasta, "copias", arquivo);
    if (!COPIA_DIARIA.test(arquivo) || !existsSync(caminho)) throw new Recusa("Essa cópia não existe mais.", 404);
    const copia = new Sqlite(new DatabaseSync(caminho, { readOnly: true }));
    try {
      return await acao(copia);
    } finally {
      copia.fechar();
    }
  }

  livrosDoDia(arquivo: string) {
    return this.abrir(arquivo, (copia) =>
      listar(copia, "SELECT l.id, l.titulo, (SELECT COALESCE(SUM(palavras), 0) FROM capitulos c WHERE c.livro_id = l.id) AS palavras FROM livros l ORDER BY l.titulo"),
    );
  }

  async restaurarDoDia(arquivo: string, livroId: string): Promise<string> {
    const pacote = await this.abrir(arquivo, (copia) => {
      const tabelas = copia.bruto.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t) => String(t.name));
      return exportarLivro(copia, livroId, new Map(tabelas.map((t) => [t, new Set(copia.bruto.prepare(`PRAGMA table_info(${t})`).all().map((c) => String(c.name)))])));
    });
    return (await restaurarLivro(this.db, "local", pacote, `cópia de ${arquivo.slice(8, 10)}/${arquivo.slice(5, 7)}`, imagemExistente)).id;
  }

  async restaurarApagado(arquivo: string): Promise<string> {
    const caminho = join(this.pasta, "copias", "apagados", arquivo);
    if (!APAGADO.test(arquivo) || !existsSync(caminho)) throw new Recusa("Essa cópia não existe mais.", 404);
    return (await restaurarLivro(this.db, "local", JSON.parse(readFileSync(caminho, "utf8")), "recuperado", imagemExistente)).id;
  }
}
