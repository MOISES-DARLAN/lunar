import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Fase } from "../../compartilhado/jornada.ts";
import { useSituacao } from "../lib/fila.ts";
import { enviarImagem } from "../lib/imagem.ts";
import type { NomeDeIcone } from "./icones.tsx";
import { Ic } from "./icones.tsx";
import { Rosto } from "./cena.tsx";

export const CHEIA: Record<Fase, number> = { 0: 0, 1: 0.25, 2: 0.5, 3: 1 };

type PropsDeTexto = { rotulo: string; valor: string; mudar: (v: string) => void; exemplo?: string; limite?: number };

export function Campo({ rotulo, valor, mudar, exemplo, limite, tipo = "text", dica, erro, completar }: PropsDeTexto & { tipo?: string; dica?: string; erro?: string; completar?: string }) {
  return (
    <label className="campo">{rotulo}
      <input type={tipo} value={valor} onChange={(e) => mudar(e.target.value)} placeholder={exemplo} maxLength={limite} autoComplete={completar} aria-invalid={erro ? true : undefined} />
      {erro ? <small className="erro" role="alert">{erro}</small> : dica && <small>{dica}</small>}
    </label>
  );
}

export function Senha({ rotulo, valor, mudar, dica, erro, completar }: PropsDeTexto & { dica?: string; erro?: string; completar: string }) {
  const [visivel, setVisivel] = useState(false);
  const id = useId();
  return (
    <div className="campo"><label htmlFor={id}>{rotulo}</label>
      <span className="senha"><input id={id} type={visivel ? "text" : "password"} value={valor} onChange={(e) => mudar(e.target.value)} autoComplete={completar} aria-invalid={erro ? true : undefined} /><button type="button" className="b q i" aria-label={visivel ? "Esconder senha" : "Mostrar senha"} onClick={() => setVisivel(!visivel)}><Ic n="olho" /></button></span>
      {erro ? <small className="erro" role="alert">{erro}</small> : dica && <small>{dica}</small>}
    </div>
  );
}

export function Area({ rotulo, valor, mudar, exemplo, limite }: PropsDeTexto) {
  return <label className="campo">{rotulo}<textarea value={valor} onChange={(e) => mudar(e.target.value)} placeholder={exemplo} maxLength={limite} spellCheck /></label>;
}

export function Escrito({ rotulo, valor, mudar, exemplo, classe = "" }: PropsDeTexto & { classe?: string }) {
  return <textarea className={`escrito ${classe}`} rows={1} aria-label={rotulo} value={valor} onChange={(e) => mudar(e.target.value)} placeholder={exemplo} spellCheck />;
}

export function Nome({ valor, mudar, rotulo, exemplo, vazio }: PropsDeTexto & { vazio?: string }) {
  return <textarea rows={1} className="titulo-solto" aria-label={rotulo} value={valor} placeholder={exemplo} maxLength={300} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} onChange={(e) => mudar(e.target.value.replace(/\s*\n\s*/g, " "))} onBlur={() => vazio && !valor.trim() && mudar(vazio)} />;
}

export function Janela({ titulo, fechar, larga, children }: { titulo: string; fechar?: () => void; larga?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const janela = ref.current!;
    if (!janela.open) janela.showModal();
    return () => janela.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} className={larga ? "larga" : undefined} onCancel={(e) => (e.preventDefault(), fechar?.())}>
      <div className="pilha"><h2 id={id}>{titulo}</h2>{children}</div>
    </dialog>
  );
}

export function useOcupado(): [boolean, (acao: () => Promise<unknown>) => Promise<boolean>] {
  const [ocupado, setOcupado] = useState(false);
  const fazer = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    try {
      await acao();
      return true;
    } catch {
      return false;
    } finally {
      setOcupado(false);
    }
  };
  return [ocupado, fazer];
}

export function Confirmar({ titulo, texto, acao, sim, fechar }: { titulo: string; texto: string; acao: string; sim: () => Promise<unknown>; fechar: () => void }) {
  const [ocupado, fazer] = useOcupado();
  return (
    <Janela titulo={titulo} fechar={fechar}>
      <p>{texto}</p>
      <div className="fila"><button type="button" className="b p" disabled={ocupado} onClick={async () => (await fazer(sim)) && fechar()}>{acao}</button><button type="button" className="b q" onClick={fechar} autoFocus>Cancelar</button></div>
    </Janela>
  );
}

export function PedirNome({ titulo, rotulo, exemplo, acao, criar, fechar, children }: { titulo: string; rotulo: string; exemplo?: string; acao: string; criar: (nome: string) => Promise<unknown>; fechar: () => void; children?: ReactNode }) {
  const [nome, setNome] = useState("");
  const [ocupado, fazer] = useOcupado();
  return (
    <Janela titulo={titulo} fechar={fechar}>
      <form className="pilha" onSubmit={async (e) => { e.preventDefault(); if (nome.trim() && !ocupado && (await fazer(() => criar(nome.trim())))) fechar(); }}>
        <Campo rotulo={rotulo} valor={nome} mudar={setNome} exemplo={exemplo} limite={300} />
        {children}
        <div className="fila"><button className="b p" disabled={!nome.trim() || ocupado}>{acao}</button><button type="button" className="b q" onClick={fechar}>Cancelar</button></div>
      </form>
    </Janela>
  );
}

export type Opcao = { icone: NomeDeIcone; nome: string; fazer: () => void } | "" | false | null | undefined;

export function Mais({ rotulo, opcoes, classe = "b q i", children, lado = "dir" }: { rotulo?: string; opcoes: Opcao[]; classe?: string; children?: ReactNode; lado?: "esq" | "dir" }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const fora = (e: Event) => {
      if (ref.current?.open && (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current.contains(e.target as Node))) ref.current.open = false;
    };
    document.addEventListener("click", fora);
    document.addEventListener("keydown", fora);
    return () => {
      document.removeEventListener("click", fora);
      document.removeEventListener("keydown", fora);
    };
  }, []);
  return (
    <details ref={ref} className={lado === "esq" ? "mais esq" : "mais"}>
      <summary className={classe} aria-label={rotulo}>{children ?? <Ic n="pontos" />}</summary>
      <div>{opcoes.map((o) => o && <button key={o.nome} type="button" onClick={() => { ref.current!.open = false; o.fazer(); }}><Ic n={o.icone} />{o.nome}</button>)}</div>
    </details>
  );
}

export function EscolherImagem({ livroId, descricao, mudar, avisar, children }: { livroId: string; descricao: string; mudar: (id: string) => void; avisar: (t: string) => void; children: (ocupado: boolean) => ReactNode }) {
  const [ocupado, fazer] = useOcupado();
  return (
    <span className="retrato">
      {children(ocupado)}
      <input type="file" accept="image/*" aria-label={`Escolher imagem de ${descricao}`} disabled={ocupado} onChange={(e) => {
        const arquivo = e.target.files?.[0];
        e.target.value = "";
        if (arquivo) void fazer(async () => { try { mudar(await enviarImagem(livroId, arquivo)); } catch (erro) { avisar((erro as Error).message); } });
      }} />
    </span>
  );
}

type Ligavel = { id: string; nome: string; imagem_id: string | null; detalhe?: string };

export function Ligados({ titulo, tipo, todos, escolhidos, mudar, endereco, vazio }: { titulo: string; tipo: "pessoa" | "lugar"; todos: Ligavel[]; escolhidos: string[]; mudar: (ids: string[]) => void; endereco: (id: string) => string; vazio?: ReactNode }) {
  const livres = todos.filter((t) => !escolhidos.includes(t.id));
  return (
    <div>
      <h3 style={{ marginBottom: 6 }}>{titulo}</h3>
      {todos.filter((t) => escolhidos.includes(t.id)).map((t) => (
        <div key={t.id} className="quem">
          {tipo === "pessoa" ? <Rosto pessoa={t} /> : <span className="miniatura"><Ic n="lugar" /></span>}
          <span><a href={endereco(t.id)}><b>{t.nome}</b></a>{t.detalhe && <small>{t.detalhe}</small>}</span>
          <button type="button" className="b q i" aria-label={`Tirar ${t.nome}`} onClick={() => mudar(escolhidos.filter((e) => e !== t.id))}><Ic n="fechar" /></button>
        </div>
      ))}
      {livres.length > 0 && <select className="leve" style={{ marginTop: 8 }} aria-label={`Adicionar em ${titulo.toLocaleLowerCase("pt-BR")}`} value="" onChange={(e) => e.target.value && mudar([...escolhidos, e.target.value])}><option value="">Adicionar</option>{livres.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select>}
      {!todos.length && vazio}
    </div>
  );
}

export function Situacao({ classe = "estado" }: { classe?: string }) {
  const { estado, quando, motivo } = useSituacao();
  if (estado === "falhou") return <div role="alert" className="falhou">Não salvo. {motivo}</div>;
  if (estado === "salvando") return <span className={classe}><Ic n="relogio" />Salvando…</span>;
  return <span className={classe}><Ic n="certo" />{quando ? `Salvo às ${quando.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h")}` : "Tudo salvo"}</span>;
}

export const quantas = (n: number, um: string, muitos: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : muitos}`;
export const palavras = (n: number) => (n ? quantas(n, "palavra", "palavras") : "Sem texto");
export const nomeDoCapitulo = (c: { id: string; titulo: string }, todos: { id: string }[]) => `${todos.findIndex((x) => x.id === c.id) + 1}. ${c.titulo.trim() || "Sem título"}`;
export const resumir = (texto: string, limite = 60) => (texto.trim().length > limite ? `${texto.trim().slice(0, limite).replace(/\s+\S*$/, "")}…` : texto.trim());
