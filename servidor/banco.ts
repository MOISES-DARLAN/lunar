export type Valor = string | number | null;
export type Linha = Record<string, Valor>;
export type Comando = { sql: string; valores: Valor[] };

export interface Banco {
  consultar(comandos: Comando[]): Promise<Linha[][]>;
  gravar(comandos: Comando[]): Promise<number[]>;
  tamanho?(): number;
}

export const sql = (texto: string, ...valores: Valor[]): Comando => ({ sql: texto, valores });

export function inserir(tabela: string, linha: Linha): Comando {
  const colunas = Object.keys(linha);
  return sql(`INSERT INTO ${tabela} (${colunas.join(", ")}) VALUES (${colunas.map(() => "?").join(", ")})`, ...Object.values(linha));
}

export async function listar<T = Linha>(db: Banco, texto: string, ...valores: Valor[]): Promise<T[]> {
  return (await db.consultar([sql(texto, ...valores)]))[0] as T[];
}

export async function um<T = Linha>(db: Banco, texto: string, ...valores: Valor[]): Promise<T | undefined> {
  return (await listar<T>(db, texto, ...valores))[0];
}

export async function proximaOrdem(db: Banco, tabela: string, livroId: string): Promise<number> {
  return (await um<{ n: number }>(db, `SELECT COALESCE(MAX(ordem), 0) + 1 AS n FROM ${tabela} WHERE livro_id = ?`, livroId))!.n;
}

export const agora = () => new Date().toISOString();
export const novoId = () => crypto.randomUUID();

type Status = 400 | 401 | 403 | 404 | 409 | 413 | 429;

export class Recusa extends Error {
  status: Status;
  pedeRobo: boolean;
  constructor(mensagem: string, status: Status = 400, pedeRobo = false) {
    super(mensagem);
    this.status = status;
    this.pedeRobo = pedeRobo;
  }
}
