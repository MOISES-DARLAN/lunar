import { useSyncExternalStore } from "react";
import { ErroApi, pedir } from "./api.ts";

export type Pendente = { metodo: "PATCH" | "PUT"; caminho: string; corpo: Record<string, unknown>; vez: number };
export type Situacao = { estado: "salvo" | "salvando" | "falhou"; quando: Date | null; motivo: string };

let prefixo = "lunar:pendente:";
let espera = 700;
const NOVA_TENTATIVA = 3000;
let esperaMaxima = 4000;

const pendentes = new Map<string, Pendente>();
const respostas = new Map<string, (resposta: unknown) => void>();
const ouvintes = new Set<() => void>();
let situacao: Situacao = { estado: "salvo", quando: null, motivo: "" };
let relogio: ReturnType<typeof setTimeout> | undefined;
let contador = 0;
let desde = 0;

function mudar(nova: Situacao) {
  situacao = nova;
  ouvintes.forEach((o) => o());
}

function guardar(caminho: string, pendente: Pendente | null) {
  try {
    if (pendente) localStorage.setItem(prefixo + caminho, JSON.stringify(pendente));
    else localStorage.removeItem(prefixo + caminho);
  } catch {
    return;
  }
}

function agendar(prazo: number) {
  clearTimeout(relogio);
  relogio = setTimeout(() => void esvaziar(), prazo);
}

export function salvar(metodo: Pendente["metodo"], caminho: string, corpo: Record<string, unknown>, aoSalvar?: (resposta: never) => void) {
  const pendente: Pendente = { metodo, caminho, corpo: { ...pendentes.get(caminho)?.corpo, ...corpo }, vez: ++contador };
  pendentes.set(caminho, pendente);
  guardar(caminho, pendente);
  if (aoSalvar) respostas.set(caminho, aoSalvar as (resposta: unknown) => void);
  if (pendentes.size === 1 && !desde) desde = Date.now();
  if (situacao.estado !== "falhou") mudar({ ...situacao, estado: "salvando" });
  if (desde && Date.now() - desde > esperaMaxima) return agendar(0);
  agendar(situacao.estado === "falhou" ? NOVA_TENTATIVA : espera);
}

let vez: Promise<unknown> = Promise.resolve();
function emSerie<T>(acao: () => Promise<T>): Promise<T> {
  const minha = vez.then(acao, acao);
  vez = minha.catch(() => {});
  return minha;
}

async function enviarTudo(limite = Infinity) {
  let recusa = "";
  let falhou = "";
  let parado = false;
  let situacaoGrave = false;
  desde = Date.now();
  for (const [caminho, pendente] of [...pendentes]) {
    if (pendente.vez > limite) continue;
    try {
      const resposta = await pedir(pendente.metodo, caminho, pendente.corpo);
      respostas.get(caminho)?.(resposta);
    } catch (erro) {
      const definitivo = erro instanceof ErroApi && (erro.status === 400 || erro.status === 404) && !caminho.endsWith("/texto");
      if (!definitivo) {
        situacaoGrave = erro instanceof ErroApi && erro.status >= 400 && erro.status < 500;
        falhou = erro instanceof ErroApi && erro.status === 404 ? "Este capítulo foi apagado em outro lugar. Recupere em Apagados e o texto será salvo." : (erro as Error).message;
        if (erro instanceof ErroApi && (erro.status === 0 || erro.status === 401)) {
          parado = erro.status === 401;
          break;
        }
        continue;
      }
      recusa = erro.message;
    }
    if (pendentes.get(caminho)?.vez === pendente.vez) {
      pendentes.delete(caminho);
      guardar(caminho, null);
    }
  }
  if (!pendentes.size) desde = 0;
  if (falhou) {
    mudar({ ...situacao, estado: "falhou", motivo: falhou });
    if (!parado) agendar(situacaoGrave ? 15_000 : NOVA_TENTATIVA);
    return;
  }
  if (recusa) mudar({ ...situacao, estado: "falhou", motivo: recusa });
  else mudar({ estado: pendentes.size ? "salvando" : "salvo", quando: new Date(), motivo: "" });
  if (pendentes.size) agendar(espera);
}

export async function esvaziar(): Promise<void> {
  clearTimeout(relogio);
  await emSerie(async () => {
    if (pendentes.size) await enviarTudo();
  });
}

export function depoisDeSalvar<T>(acao: () => Promise<T>): Promise<T> {
  const limite = contador;
  return emSerie(async () => {
    if (pendentes.size) await enviarTudo(limite);
    return acao();
  });
}

export function usarConta(conta: string, online: boolean) {
  const novo = online ? `lunar:conta:${conta}:pendente:` : "lunar:pendente:";
  if (novo === prefixo) return;
  clearTimeout(relogio);
  pendentes.clear();
  respostas.clear();
  prefixo = novo;
  espera = online ? 2500 : 700;
  esperaMaxima = online ? 9000 : 4000;
  desde = 0;
  mudar({ estado: "salvo", quando: null, motivo: "" });
}

export const haPendentes = () => pendentes.size > 0;

export const pendenteDe = (caminho: string) => pendentes.get(caminho);

export function atualizarBase(caminho: string, base: number) {
  const pendente = pendentes.get(caminho);
  if (!pendente) return;
  pendente.corpo.base = base;
  guardar(caminho, pendente);
}

export async function recuperarPendentes(): Promise<number> {
  try {
    for (const chave of Object.keys(localStorage).filter((k) => k.startsWith(prefixo))) {
      const pendente = JSON.parse(localStorage.getItem(chave) ?? "null") as Pendente | null;
      if (pendente && !pendentes.has(pendente.caminho)) pendentes.set(pendente.caminho, { ...pendente, vez: ++contador });
    }
  } catch {
    return 0;
  }
  const quantos = pendentes.size;
  await esvaziar();
  return quantos - pendentes.size;
}

export function useSituacao(): Situacao {
  return useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    () => situacao,
  );
}

window.addEventListener("beforeunload", (evento) => {
  if (!pendentes.size) return;
  void esvaziar();
  evento.preventDefault();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") void esvaziar();
});
