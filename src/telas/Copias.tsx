import { useEffect, useState } from "react";
import { pedir } from "../lib/api.ts";
import { caminho, ir } from "../lib/rota.ts";
import { Lua, palavras } from "../pecas/pecas.tsx";

type Lista = { dias: { arquivo: string; dia: string; alterada: string }[]; apagados: { arquivo: string; nome: string; dia: string }[] };
type LivroDoDia = { id: string; titulo: string; palavras: number };

const porExtenso = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

export function Copias() {
  const [lista, setLista] = useState<Lista | null>(null);
  const [livros, setLivros] = useState<Record<string, LivroDoDia[]>>({});
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const tentar = async (acao: () => Promise<void>) => {
    setErro("");
    setOcupado(true);
    try {
      await acao();
    } catch (motivo) {
      setErro((motivo as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  useEffect(() => void tentar(async () => setLista(await pedir<Lista>("GET", "/copias"))), []);
  const restaurar = (endereco: string, corpo: unknown) => tentar(async () => ir(caminho((await pedir<{ id: string }>("POST", endereco, corpo)).id, "capitulos")));

  return (
    <div className="entrada">
      <aside><a href="#/" style={{ color: "#fff", font: "800 34px/1 var(--livro)", textDecoration: "none" }}>Lunar</a><Lua fase={1} tamanho={300} muda /><p style={{ color: "#D5E3E4" }}>Restaurar sempre cria um livro novo. O que você tem hoje não é trocado.</p></aside>
      <main className="alto">
        <div className="pilha" style={{ gap: 32 }}>
          <div className="pilha junto"><a href="#/">Meus livros</a><h1>Cópias de segurança</h1><p className="texto2">A Lunar guarda uma cópia de cada dia em que você escreve, neste computador. Para se proteger de um defeito no disco, baixe a cópia do livro em Capa e PDF e guarde em outro lugar.</p></div>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <section className="pilha junto">
            <h2>De um arquivo</h2>
            <label className="campo"><span>Arquivo que você baixou (.lunar.json)</span>
              <input type="file" accept=".json" disabled={ocupado} onChange={(e) => {
                const arquivo = e.target.files?.[0];
                e.target.value = "";
                if (arquivo) void tentar(async () => {
                  let conteudo: unknown;
                  try { conteudo = JSON.parse(await arquivo.text()); } catch { throw new Error("Este arquivo não é uma cópia de livro da Lunar, ou está incompleto."); }
                  ir(caminho((await pedir<{ id: string }>("POST", "/copias/arquivo", conteudo)).id, "capitulos"));
                });
              }} />
            </label>
          </section>
          <section className="pilha junto">
            <h2>Por dia</h2>
            {lista?.dias.length === 0 && <p className="suave">Nenhuma cópia ainda. A primeira é feita quando você começar a escrever.</p>}
            {lista?.dias.map((d) => (
              <details key={d.arquivo} onToggle={(e) => { if (e.currentTarget.open && !livros[d.arquivo]) void tentar(async () => { const l = await pedir<LivroDoDia[]>("GET", `/copias/dias/${d.arquivo}`); setLivros((x) => ({ ...x, [d.arquivo]: l })); }); }}>
                <summary>{porExtenso(d.dia)}</summary>
                <ul className="linhas">
                  {livros[d.arquivo]?.map((l) => <li key={l.id}><span className="cresce"><b>{l.titulo}</b> <span className="suave">{palavras(l.palavras)}</span></span><button type="button" className="segundo" disabled={ocupado} onClick={() => void restaurar(`/copias/dias/${d.arquivo}/restaurar`, { livro_id: l.id })}>Restaurar</button></li>)}
                  {livros[d.arquivo]?.length === 0 && <li className="suave">Nenhum livro nesse dia</li>}
                </ul>
              </details>
            ))}
          </section>
          {lista && lista.apagados.length > 0 && (
            <section className="pilha junto">
              <h2>Apagados</h2>
              <ul className="linhas">{lista.apagados.map((a) => <li key={a.arquivo}><span className="cresce"><b>{a.nome}</b><br /><span className="suave">{porExtenso(a.dia)}</span></span><button type="button" className="segundo" disabled={ocupado} onClick={() => void restaurar("/copias/apagados/restaurar", { arquivo: a.arquivo })}>Restaurar</button></li>)}</ul>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
