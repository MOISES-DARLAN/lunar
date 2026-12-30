import { useEffect, useState } from "react";
import { pedir } from "../lib/api.ts";
import { useAviso } from "../lib/aviso.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { palavras, useOcupado } from "../pecas/pecas.tsx";
import { Topo } from "../pecas/Topo.tsx";

type Lista = { dias: { arquivo: string; dia: string }[]; apagados: { arquivo: string; nome: string; dia: string }[] };
type LivroDoDia = { id: string; titulo: string; palavras: number };
const porExtenso = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

export function Copias() {
  const [lista, setLista] = useState<Lista | null>(null);
  const [livros, setLivros] = useState<Record<string, LivroDoDia[]>>({});
  const [avisar, aviso] = useAviso();
  const [ocupado, fazer] = useOcupado();
  const tentar = (acao: () => Promise<unknown>) => void fazer(() => acao().catch((erro: Error) => avisar(erro.message)));
  useEffect(() => tentar(async () => setLista(await pedir<Lista>("GET", "/copias"))), []);
  const restaurar = (endereco: string, corpo: unknown) => tentar(async () => ir(caminho((await pedir<{ id: string }>("POST", endereco, corpo)).id, "capitulos")));
  return (
    <>
      <div style={{ background: "var(--noite)" }}><Topo parte="copias" avisar={avisar} /></div>
      <main className="conta">
        <h1 style={{ margin: 0 }}>Cópias por dia</h1>
        <p className="suave" style={{ fontSize: 17.8, marginBottom: 18 }}>A Lunar guarda uma cópia de cada dia em que você escreve. Restaurar cria um livro novo; o de hoje não é trocado.</p>
        {lista?.dias.length === 0 && <div className="vazio"><h2>Nenhuma cópia ainda</h2><p>A primeira é feita quando você começar a escrever.</p></div>}
        {lista?.dias.map((d) => (
          <details key={d.arquivo} className="quadro" onToggle={(e) => { if (e.currentTarget.open && !livros[d.arquivo]) tentar(async () => { const l = await pedir<LivroDoDia[]>("GET", `/copias/dias/${d.arquivo}`); setLivros((x) => ({ ...x, [d.arquivo]: l })); }); }}>
            <summary style={{ fontWeight: 650, fontSize: 17.8, cursor: "pointer" }}>{porExtenso(d.dia)}</summary>
            <ul className="linhas" style={{ marginTop: 18 }}>{livros[d.arquivo]?.map((l) => <li key={l.id}><span className="cresce"><b>{l.titulo}</b><br /><span className="suave">{palavras(l.palavras)}</span></span><button type="button" className="b c" disabled={ocupado} onClick={() => restaurar(`/copias/dias/${d.arquivo}/restaurar`, { livro_id: l.id })}>Restaurar</button></li>)}{livros[d.arquivo]?.length === 0 && <li className="suave">Nenhum livro nesse dia</li>}</ul>
          </details>
        ))}
        {lista && lista.apagados.length > 0 && <section className="quadro"><h2>Apagados na versão anterior</h2><ul className="linhas">{lista.apagados.map((a) => <li key={a.arquivo}><span className="cresce"><b>{a.nome}</b><br /><span className="suave">{porExtenso(a.dia)}</span></span><button type="button" className="b c" disabled={ocupado} onClick={() => restaurar("/copias/apagados/restaurar", { arquivo: a.arquivo })}>Restaurar</button></li>)}</ul></section>}
      </main>
      {aviso}
    </>
  );
}
