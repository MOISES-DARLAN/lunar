import { useSyncExternalStore } from "react";

export type Rota = { livro: string | null; parte: string; item: string | null };

let ultimoHash = "";
let ultima: Rota = { livro: null, parte: "", item: null };

function ler(): Rota {
  if (location.hash === ultimoHash) return ultima;
  ultimoHash = location.hash;
  const [area, livro, parte, item] = location.hash.replace(/^#\/?/, "").split("/");
  ultima = area === "livro" && livro ? { livro, parte: parte || "enredo", item: item || null } : { livro: null, parte: area || "", item: livro || null };
  return ultima;
}

export function useRota(): Rota {
  return useSyncExternalStore((o) => {
    window.addEventListener("hashchange", o);
    return () => window.removeEventListener("hashchange", o);
  }, ler);
}

export const caminho = (livro: string, parte: string, item?: string | null) => `#/livro/${livro}/${parte}${item ? `/${item}` : ""}`;
export const ir = (destino: string) => {
  location.hash = destino;
};
