import { useSyncExternalStore } from "react";
import type { Conta, Sessao } from "../../compartilhado/tipos.ts";
import { definirModo, pedir } from "./api.ts";
import { recuperarPendentes, usarConta } from "./fila.ts";
import { esquecerTudo } from "./guardados.ts";

let sessao: Sessao = { modo: "local", conta: null, robo: null };
const ouvintes = new Set<() => void>();

export const sessaoAtual = () => sessao;

function mudar(nova: Sessao) {
  if (nova.conta?.id !== sessao.conta?.id) esquecerTudo();
  sessao = nova;
  definirModo(nova.modo === "online");
  if (nova.conta) usarConta(nova.conta.id, nova.modo === "online");
  ouvintes.forEach((o) => o());
}

export async function abrirSessao(): Promise<number> {
  mudar(await pedir<Sessao>("GET", "/sessao"));
  return sessao.conta ? recuperarPendentes() : 0;
}

export async function assumirConta(conta: Conta): Promise<void> {
  mudar({ ...sessao, conta, cuida: false });
  void pedir<Sessao>("GET", "/sessao").then((nova) => nova.conta?.id === sessao.conta?.id && mudar({ ...sessao, cuida: nova.cuida }), () => {});
  await recuperarPendentes();
}

export const mudarConta = (conta: Conta) => mudar({ ...sessao, conta });

export function esquecerConta() {
  mudar({ ...sessao, conta: null, cuida: false });
}

export function useSessao(): Sessao {
  return useSyncExternalStore((o) => {
    ouvintes.add(o);
    return () => ouvintes.delete(o);
  }, sessaoAtual);
}

export async function chaveDaSenha(email: string, senha: string): Promise<string> {
  const texto = new TextEncoder();
  const material = await crypto.subtle.importKey("raw", texto.encode(senha.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: texto.encode(`lunar:${email.trim().toLowerCase()}`), iterations: 310_000 }, material, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
