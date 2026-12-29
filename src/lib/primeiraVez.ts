import type { Cor, Desenho } from "../../compartilhado/capas.ts";
import { ehCor, ehDesenho } from "../../compartilhado/capas.ts";

export type Rascunho = { passo: number; nome: string; respostas: string[]; titulo: string; autor: string };
export function lerRascunho(livro: string): Rascunho | null {
  try {
    const r = JSON.parse(ler(() => localStorage, `lunar:comecar:${livro}`) ?? "null") as Rascunho | null;
    return r && Array.isArray(r.respostas) && r.respostas.length === 4 && r.respostas.every((x) => typeof x === "string") ? r : null;
  } catch {
    return null;
  }
}
export const guardarRascunho = (livro: string, rascunho: Rascunho | null) => gravar(() => localStorage, `lunar:comecar:${livro}`, rascunho && JSON.stringify(rascunho));

type Marco = "apresentacao" | "passeio";
export type CapaEscolhida = { titulo: string; capa_desenho: Desenho; capa_cor: Cor };

const ler = (onde: () => Storage, chave: string) => {
  try {
    return onde().getItem(chave);
  } catch {
    return null;
  }
};
const gravar = (onde: () => Storage, chave: string, valor: string | null) => {
  try {
    if (valor === null) onde().removeItem(chave);
    else onde().setItem(chave, valor);
  } catch {
    return;
  }
};

export const jaViu = (marco: Marco) => ler(() => localStorage, `lunar:visto:${marco}`) === "1";
export const marcarVisto = (marco: Marco) => gravar(() => localStorage, `lunar:visto:${marco}`, "1");

export function capaEscolhida(): CapaEscolhida {
  try {
    const c = JSON.parse(ler(() => sessionStorage, "lunar:capa") ?? "null") as Partial<CapaEscolhida> | null;
    return { titulo: typeof c?.titulo === "string" ? c.titulo : "", capa_desenho: ehDesenho(c?.capa_desenho) ? c.capa_desenho : "mar", capa_cor: ehCor(c?.capa_cor) ? c.capa_cor : "lilas" };
  } catch {
    return { titulo: "", capa_desenho: "mar", capa_cor: "lilas" };
  }
}
export const escolherCapa = (capa: CapaEscolhida | null) => gravar(() => sessionStorage, "lunar:capa", capa && JSON.stringify(capa));
