import type { Banco, Comando, Linha } from "./banco.ts";

type Preparado = { bind(...valores: unknown[]): Preparado };
type Resultado = { results?: unknown[]; meta?: { changes?: number; size_after?: number } };
export type BaseD1 = { prepare(sql: string): Preparado; batch(preparados: Preparado[]): Promise<Resultado[]> };

export class D1 implements Banco {
  base: BaseD1;
  private bytes = 0;

  constructor(base: BaseD1) {
    this.base = base;
  }

  private async lote(comandos: Comando[]): Promise<Resultado[]> {
    const resultados = await this.base.batch(comandos.map((c) => this.base.prepare(c.sql).bind(...c.valores)));
    this.bytes = resultados.at(-1)?.meta?.size_after ?? this.bytes;
    return resultados;
  }

  tamanho(): number {
    return this.bytes;
  }

  async consultar(comandos: Comando[]): Promise<Linha[][]> {
    return (await this.lote(comandos)).map((r) => (r.results ?? []) as Linha[]);
  }

  async gravar(comandos: Comando[]): Promise<number[]> {
    if (!comandos.length) return [];
    return (await this.lote(comandos)).map((r) => r.meta?.changes ?? 0);
  }
}
