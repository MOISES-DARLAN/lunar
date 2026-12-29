import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Fase } from "../../compartilhado/jornada.ts";
import { FASES } from "../../compartilhado/jornada.ts";
import { useSituacao } from "../lib/fila.ts";
import { enviarImagem } from "../lib/imagem.ts";

const LUAS = ["", "M12 2A10 10 0 0 1 12 22A12.5 12.5 0 0 0 12 2Z", "M12 2A10 10 0 0 1 12 22Z", "M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2Z"];

export function Lua({ fase, tamanho = 36, marcada, muda }: { fase: Fase; tamanho?: number; marcada?: boolean; muda?: boolean }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" {...(muda ? { "aria-hidden": true } : { role: "img", "aria-label": FASES[fase] })}>
      <circle cx="12" cy="12" r="11.2" fill="#0C2F36" stroke={marcada ? "#FFFFFF" : "#5C8C94"} strokeWidth={marcada ? 1.6 : 0.7} />
      <circle cx="12" cy="12" r="9" fill="#1C525B" />
      <path d={LUAS[fase]} fill="#F7D154" transform="translate(1.2 1.2) scale(0.9)" />
    </svg>
  );
}

type PropsDeTexto = { rotulo: string; valor: string; mudar: (v: string) => void; exemplo?: string; alto?: boolean; limite?: number };

export function Area({ rotulo, valor, mudar, exemplo, limite }: PropsDeTexto) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <textarea value={valor} onChange={(e) => mudar(e.target.value)} placeholder={exemplo} maxLength={limite} spellCheck />
    </label>
  );
}

export function Campo({ rotulo, valor, mudar, exemplo, limite }: PropsDeTexto) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <input type="text" value={valor} onChange={(e) => mudar(e.target.value)} placeholder={exemplo} maxLength={limite} />
    </label>
  );
}

export function Nome({ valor, mudar, rotulo, exemplo, vazio }: { valor: string; mudar: (v: string) => void; rotulo: string; exemplo?: string; vazio?: string }) {
  return (
    <input
      type="text"
      className="nome-grande"
      aria-label={rotulo}
      value={valor}
      placeholder={exemplo}
      maxLength={300}
      onChange={(e) => mudar(e.target.value)}
      onBlur={() => vazio && !valor.trim() && mudar(vazio)}
    />
  );
}

export function Janela({ titulo, fechar, larga, children }: { titulo: string; fechar: () => void; larga?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const janela = ref.current!;
    if (!janela.open) janela.showModal();
    return () => janela.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} className={larga ? "larga" : undefined} onCancel={(e) => (e.preventDefault(), fechar())}>
      <div className="pilha">
        <h2 id={id}>{titulo}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function Confirmar({ titulo, texto, acao, sim, fechar }: { titulo: string; texto: string; acao: string; sim: () => Promise<unknown> | void; fechar: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const confirmar = async () => {
    setOcupado(true);
    try {
      await sim();
      fechar();
    } catch {
      setOcupado(false);
    }
  };
  return (
    <Janela titulo={titulo} fechar={fechar}>
      <p>{texto}</p>
      <div className="fila">
        <button type="button" className="principal" onClick={confirmar} disabled={ocupado}>{acao}</button>
        <button type="button" className="segundo" onClick={fechar} autoFocus>Cancelar</button>
      </div>
    </Janela>
  );
}

export function PedirNome({ titulo, rotulo, exemplo, acao, criar, fechar, children }: { titulo: string; rotulo: string; exemplo?: string; acao: string; criar: (nome: string) => Promise<unknown>; fechar: () => void; children?: ReactNode }) {
  const [nome, setNome] = useState("");
  const [ocupado, setOcupado] = useState(false);
  return (
    <Janela titulo={titulo} fechar={fechar}>
      <form
        className="pilha"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!nome.trim() || ocupado) return;
          setOcupado(true);
          try {
            await criar(nome.trim());
            fechar();
          } catch {
            setOcupado(false);
          }
        }}
      >
        <Campo rotulo={rotulo} valor={nome} mudar={setNome} exemplo={exemplo} limite={300} />
        {children}
        <div className="fila">
          <button className="principal" disabled={!nome.trim() || ocupado}>{acao}</button>
          <button type="button" className="segundo" onClick={fechar}>Cancelar</button>
        </div>
      </form>
    </Janela>
  );
}

export function Foto({ livroId, imagemId, mudar, texto, descricao, larga, avisar }: { livroId: string; imagemId: string | null; mudar: (id: string | null) => void; texto: string; descricao: string; larga?: boolean; avisar: (t: string) => void }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <div className="pilha junto" style={larga ? undefined : { flex: "none", gap: 4 }}>
      <div className={larga ? "foto larga" : "foto"}>
        {ocupado ? "Guardando…" : texto}
        {imagemId && <img src={`/api/imagens/${imagemId}`} alt={descricao} />}
        <input
          type="file"
          accept="image/*"
          aria-label={imagemId ? `Trocar imagem de ${descricao}` : `Escolher imagem de ${descricao}`}
          onChange={async (e) => {
            const arquivo = e.target.files?.[0];
            e.target.value = "";
            if (!arquivo) return;
            setOcupado(true);
            try {
              mudar(await enviarImagem(livroId, arquivo));
            } catch (erro) {
              avisar((erro as Error).message);
            } finally {
              setOcupado(false);
            }
          }}
        />
      </div>
      {imagemId && <button type="button" className="simples inicio" onClick={() => mudar(null)}>Tirar imagem</button>}
    </div>
  );
}

type Opcao = { id: string; nome: string };

export function Etiquetas({ titulo, tipo, todos, escolhidos, mudar, endereco }: { titulo: string; tipo: "pessoa" | "lugar"; todos: Opcao[]; escolhidos: string[]; mudar: (ids: string[]) => void; endereco: (id: string) => string }) {
  const livres = todos.filter((t) => !escolhidos.includes(t.id));
  return (
    <div className="pilha junto">
      <h3>{titulo}</h3>
      <div className="etiquetas">
        {todos.filter((t) => escolhidos.includes(t.id)).map((t) => (
          <span key={t.id} className={tipo === "lugar" ? "etiqueta lugar" : "etiqueta"}>
            <a href={endereco(t.id)}>{t.nome}</a>
            <button type="button" aria-label={`Tirar ${t.nome}`} onClick={() => mudar(escolhidos.filter((e) => e !== t.id))}>×</button>
          </span>
        ))}
        {livres.length > 0 && (
          <select aria-label={`Adicionar em ${titulo.toLocaleLowerCase("pt-BR")}`} value="" onChange={(e) => e.target.value && mudar([...escolhidos, e.target.value])}>
            <option value="">Adicionar</option>
            {livres.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
          </select>
        )}
        {todos.length === 0 && <span className="suave">{tipo === "lugar" ? "Nenhum lugar criado ainda" : "Nenhum personagem criado ainda"}</span>}
      </div>
    </div>
  );
}

export function Situacao() {
  const { estado, quando, motivo } = useSituacao();
  if (estado === "falhou") return <div role="alert" className="situacao falhou">Não salvo. {motivo}</div>;
  return (
    <div className="situacao">
      {estado === "salvando" ? "Salvando…" : (
        <>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.5L6 12.5L14 4" fill="none" stroke="currentColor" strokeWidth="2.4" /></svg>
          {quando ? `Salvo às ${quando.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h")}` : "Tudo salvo"}
        </>
      )}
    </div>
  );
}

export function Seta({ sentido }: { sentido: "cima" | "baixo" }) {
  return <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={sentido === "cima" ? "M3 11L9 5L15 11" : "M3 7L9 13L15 7"} fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
}

export const quantas = (n: number, um: string, muitos: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : muitos}`;
export const palavras = (n: number) => (n ? quantas(n, "palavra", "palavras") : "Sem texto");
export const nomeDoCapitulo = (c: { id: string; titulo: string }, todos: { id: string }[]) => `${todos.findIndex((x) => x.id === c.id) + 1}. ${c.titulo.trim() || "Sem título"}`;
