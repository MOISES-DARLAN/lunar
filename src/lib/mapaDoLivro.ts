import { mapaTinta } from "../../compartilhado/mapaTinta.ts";
import { MAR, abrirTerreno } from "../../compartilhado/terreno.ts";
import type { Dados } from "../../compartilhado/tipos.ts";
import { tipoDe } from "../mapa/construcoes.ts";
import { pedir } from "./api.ts";
import { esvaziar } from "./fila.ts";

export async function paginaDoMapa({ livro, lugares }: Pick<Dados, "livro" | "lugares">): Promise<string | null> {
  await esvaziar();
  const terreno = abrirTerreno((await pedir<{ dados: string }>("GET", `/livros/${livro.id}/mapas/mundo`)).dados);
  if (!terreno?.altura.some((h) => h > MAR)) return null;
  const noMapa = lugares.flatMap((l) => (l.mapa_x === null || l.mapa_y === null || l.no_mapa_id ? [] : [{ nome: l.nome, x: l.mapa_x, z: l.mapa_y, tipo: tipoDe(l, lugares.some((o) => o.pai_id === l.id)) }]));
  return mapaTinta(terreno, noMapa, livro.titulo);
}
