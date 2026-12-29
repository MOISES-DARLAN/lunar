import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { nomeDoArquivo } from "../compartilhado/nomes.ts";
import type { Banco } from "./banco.ts";
import { Recusa, listar, um } from "./banco.ts";
import { exportarLivro, restaurarLivro } from "./livros.ts";

const DIAS_GUARDADOS = 60;
const INTERVALO = 20 * 60 * 1000;
const COPIA_DIARIA = /^\d{4}-\d{2}-\d{2}\.db$/;
const APAGADO = /^[^\\/]+\.lunar\.json$/;

function dia(data: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`;
}

export class Copias {
  db: Banco;
  pasta: string;
  relogio: () => Date;
  ultima = 0;

  constructor(db: Banco, pasta: string, relogio: () => Date = () => new Date()) {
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
    this.db.prepare("VACUUM INTO ?").run(provisorio);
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

  guardarApagado(livroId: string, motivo: string): void {
    const pacote = exportarLivro(this.db, livroId, null);
    const quando = this.relogio().toISOString().slice(0, 19).replaceAll(":", "-");
    const nome = `${quando} ${nomeDoArquivo(String(pacote.livro.titulo))} (${motivo}).lunar.json`;
    writeFileSync(join(this.pasta, "copias", "apagados", nome), JSON.stringify(pacote));
  }

  listar() {
    const apagados = readdirSync(join(this.pasta, "copias", "apagados")).filter((a) => APAGADO.test(a)).sort().reverse();
    return {
      dias: this.diarias().reverse().map((arquivo) => ({ arquivo, dia: arquivo.slice(0, 10), alterada: statSync(join(this.pasta, "copias", arquivo)).mtime.toISOString() })),
      apagados: apagados.map((arquivo) => ({ arquivo, nome: arquivo.slice(20, -".lunar.json".length), dia: arquivo.slice(0, 10) })),
    };
  }

  private abrir<T>(arquivo: string, acao: (copia: Banco) => T): T {
    const caminho = join(this.pasta, "copias", arquivo);
    if (!COPIA_DIARIA.test(arquivo) || !existsSync(caminho)) throw new Recusa("Essa cópia não existe mais.", 404);
    const copia = new DatabaseSync(caminho, { readOnly: true });
    try {
      return acao(copia);
    } finally {
      copia.close();
    }
  }

  livrosDoDia(arquivo: string) {
    return this.abrir(arquivo, (copia) =>
      listar(copia, "SELECT l.id, l.titulo, (SELECT COALESCE(SUM(palavras), 0) FROM capitulos c WHERE c.livro_id = l.id) AS palavras FROM livros l ORDER BY l.titulo"),
    );
  }

  restaurarDoDia(arquivo: string, livroId: string): string {
    const pacote = this.abrir(arquivo, (copia) => exportarLivro(copia, livroId, null));
    return this.trazer(pacote, `cópia de ${arquivo.slice(8, 10)}/${arquivo.slice(5, 7)}`);
  }

  restaurarApagado(arquivo: string): string {
    const caminho = join(this.pasta, "copias", "apagados", arquivo);
    if (!APAGADO.test(arquivo) || !existsSync(caminho)) throw new Recusa("Essa cópia não existe mais.", 404);
    return this.trazer(JSON.parse(readFileSync(caminho, "utf8")), "recuperado");
  }

  trazer(pacote: unknown, marca: string): string {
    const id = restaurarLivro(this.db, this.pasta, pacote);
    const titulo = um<{ titulo: string }>(this.db, "SELECT titulo FROM livros WHERE id = ?", id)!.titulo;
    const repetido = um(this.db, "SELECT id FROM livros WHERE titulo = ? AND id <> ?", titulo, id);
    if (repetido) this.db.prepare("UPDATE livros SET titulo = ? WHERE id = ?").run(`${titulo} (${marca})`, id);
    return id;
  }
}
