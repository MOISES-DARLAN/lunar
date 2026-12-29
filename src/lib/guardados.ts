import type { Dados, LivroNaLista } from "../../compartilhado/tipos.ts";
import { pedir } from "./api.ts";
import { esvaziar, pendenteDe } from "./fila.ts";

type Texto = { texto: string; revisao: number };

export const livrosGuardados = new Map<string, Dados>();
const textos = new Map<string, { quando: number; pedido: Promise<Texto> }>();
let lista: LivroNaLista[] | null = null;

export const listaGuardada = () => lista;
export const guardarLista = (nova: LivroNaLista[]) => void (lista = nova);

export function esquecerTudo() {
  livrosGuardados.clear();
  textos.clear();
  lista = null;
}

export function adiantarTexto(id: string): Promise<Texto> {
  const guardado = textos.get(id);
  if (guardado && Date.now() - guardado.quando < 5000) return guardado.pedido;
  const ler = () => pedir<Texto>("GET", `/capitulos/${id}`);
  const pedido = pendenteDe(`/capitulos/${id}/texto`) ? esvaziar().then(ler) : ler();
  textos.set(id, { quando: Date.now(), pedido });
  pedido.catch(() => textos.delete(id));
  return pedido;
}

export function lerTexto(id: string): Promise<Texto> {
  const pedido = adiantarTexto(id);
  textos.delete(id);
  return pedido;
}

export const textoNovo = (id: string) => void textos.set(id, { quando: Date.now(), pedido: Promise.resolve({ texto: "", revisao: 0 }) });

export const adiantar = (id: string) => ({ onPointerEnter: () => void adiantarTexto(id).catch(() => {}), onFocus: () => void adiantarTexto(id).catch(() => {}) });
