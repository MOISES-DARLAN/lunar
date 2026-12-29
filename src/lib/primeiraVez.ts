import type { Cor, Desenho } from "../../compartilhado/capas.ts";
import { ehCor, ehDesenho } from "../../compartilhado/capas.ts";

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
