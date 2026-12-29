import type { Banco, Comando, Linha } from "./banco.ts";

type Preparado = { bind(...valores: unknown[]): Preparado };
type Resultado = { results?: unknown[]; meta?: { changes?: number } };
export type BaseD1 = { prepare(sql: string): Preparado; batch(preparados: Preparado[]): Promise<Resultado[]> };

export class D1 implements Banco {
  base: BaseD1;

  constructor(base: BaseD1) {
    this.base = base;
  }

  private lote(comandos: Comando[]): Promise<Resultado[]> {
    return this.base.batch(comandos.map((c) => this.base.prepare(c.sql).bind(...c.valores)));
  }

  async consultar(comandos: Comando[]): Promise<Linha[][]> {
    return (await this.lote(comandos)).map((r) => (r.results ?? []) as Linha[]);
  }

  async gravar(comandos: Comando[]): Promise<number[]> {
    if (!comandos.length) return [];
    return (await this.lote(comandos)).map((r) => r.meta?.changes ?? 0);
  }
}
