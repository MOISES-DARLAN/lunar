import { useCallback, useEffect, useState } from "react";
import type { Apagados as Lista, DaCapa } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { useAviso } from "../lib/aviso.tsx";
import { Arte } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { Confirmar, palavras, quantas, useOcupado } from "../pecas/pecas.tsx";
import { Topo } from "../pecas/Topo.tsx";

type Item = { tipo: "livros" | "capitulos"; id: string; nome: string; detalhe: string; quando: string; capa: DaCapa };

const prazo = (quando: string) => {
  const dias = Math.max(0, 30 - Math.floor((Date.now() - Date.parse(quando)) / 864e5));
  return dias <= 1 ? "Some amanhã" : `Some em ${dias} dias`;
};

export function Apagados() {
  const [itens, setItens] = useState<Item[] | null>(null);
  const [vez, setVez] = useState<Item | null>(null);
  const [avisar, aviso] = useAviso();
  const [ocupado, fazer] = useOcupado();
  const ler = useCallback(async () => {
    const { livros, capitulos } = await pedir<Lista>("GET", "/apagados");
    setItens([
      ...livros.map((l): Item => ({ tipo: "livros", id: l.id, nome: l.titulo, detalhe: `Livro, ${l.capitulos ? quantas(l.capitulos, "capítulo", "capítulos") : "sem capítulos"}`, quando: l.apagado_em, capa: l })),
      ...capitulos.map((c): Item => ({ tipo: "capitulos", id: c.id, nome: c.titulo.trim() || "Capítulo sem título", detalhe: `Capítulo de ${c.livro}, ${palavras(c.palavras)}`, quando: c.apagado_em, capa: { ...c, titulo: c.livro } })),
    ].sort((a, b) => b.quando.localeCompare(a.quando)));
  }, []);
  useEffect(() => void ler().catch((erro: Error) => (setItens([]), avisar(erro.message))), [ler]);
  const recuperar = (i: Item) => fazer(async () => {
    try {
      await pedir("POST", `/apagados/${i.tipo}/${i.id}/recuperar`, {});
      await ler();
      avisar(i.tipo === "livros" ? "O livro voltou para a estante." : `O capítulo voltou para o fim de ${i.capa.titulo}.`);
    } catch (erro) {
      avisar((erro as Error).message);
    }
  });
  return (
    <>
      <div style={{ background: "var(--noite)" }}><Topo parte="apagados" avisar={avisar} /></div>
      <main className="conta">
        <h1 style={{ margin: 0 }}>Apagados</h1>
        <p className="suave" style={{ fontSize: 17.8, marginBottom: 18 }}>Mudou de ideia? Tudo fica guardado aqui por 30 dias.</p>
        {itens?.length === 0 && <div className="vazio"><h2>Nada por aqui</h2><p>Livros e capítulos que você apagar aparecem nesta tela.</p></div>}
        {itens?.map((i) => (
          <div key={i.id} className="resto"><Arte semTexto livro={i.capa} /><div><b>{i.nome}</b><p className="suave">{i.detalhe}. {prazo(i.quando)}</p></div>
            <div className="fila"><button type="button" className="b c" disabled={ocupado} onClick={() => void recuperar(i)}>Recuperar</button><button type="button" className="b q i" aria-label={`Apagar ${i.nome} de vez`} title="Apagar de vez" onClick={() => setVez(i)}><Ic n="lixo" /></button></div></div>
        ))}
      </main>
      {vez && <Confirmar titulo={`Apagar "${vez.nome}" de vez?`} texto="Depois disso, não dá para recuperar por aqui." acao="Apagar de vez" fechar={() => setVez(null)} sim={async () => { await pedir("DELETE", `/apagados/${vez.tipo}/${vez.id}`); await ler(); }} />}
      {aviso}
    </>
  );
}
