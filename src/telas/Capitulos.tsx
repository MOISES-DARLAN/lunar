import { useState } from "react";
import { FASES, faseDoCapitulo } from "../../compartilhado/jornada.ts";
import type { Capitulo } from "../../compartilhado/tipos.ts";
import { adiantar } from "../lib/guardados.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Ic } from "../pecas/icones.tsx";
import { Lua } from "../pecas/LuaViva.tsx";
import { CHEIA, Confirmar, nomeDoCapitulo, palavras, useOcupado } from "../pecas/pecas.tsx";

export function Capitulos() {
  const { dados, criar, ordenar, apagar } = useLivro();
  const [excluir, setExcluir] = useState<Capitulo | null>(null);
  const [ocupado, fazer] = useOcupado();
  const livro = dados.livro.id;
  const ids = dados.capitulos.map((c) => c.id);
  const mover = (i: number, j: number) => {
    const nova = [...ids];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    void fazer(() => ordenar("capitulos", nova));
  };
  const novo = () => void fazer(async () => ir(caminho(livro, "escrever", await criar("capitulos", { titulo: "" }))));
  const etapasDe = (id: string) => dados.etapas.filter((e) => dados.capitulo_etapa.some((l) => l.capitulo_id === id && l.etapa_id === e.id)).map((e) => e.nome).join(", ");
  const sem = dados.etapas.filter((e) => !e.pulada && !dados.capitulo_etapa.some((l) => l.etapa_id === e.id));
  return (
    <main className="pagina">
      <div className="fila pontas"><h1>Capítulos</h1>{ids.length > 0 && <button type="button" className="b p" disabled={ocupado} onClick={novo}><Ic n="mais" />Novo capítulo</button>}</div>
      {ids.length === 0 && <div className="vazio"><h2>A primeira linha espera por você</h2><p>Comece por qualquer parte da história. A ordem pode mudar depois.</p><button type="button" className="b p" disabled={ocupado} onClick={novo}>Escrever o primeiro capítulo<Ic n="seta" /></button></div>}
      {ids.length > 0 && <ol className="pilha" style={{ gap: 12 }}>{dados.capitulos.map((c, i) => {
        const fase = faseDoCapitulo(c.id, dados);
        const nome = c.titulo.trim() || "capítulo sem título";
        return (
          <li key={c.id} className="capitulo">
            <Lua cheia={CHEIA[fase]} />
            <div><a href={caminho(livro, "escrever", c.id)} {...adiantar(c.id)}>{nomeDoCapitulo(c, dados.capitulos)}</a><div className="suave">{etapasDe(c.id) || "Nenhuma etapa ligada"}</div></div>
            <div className="contagem"><b>{FASES[fase]}</b><div className="suave">{palavras(c.palavras)}</div></div>
            <div className="fila" style={{ gap: 2, flexWrap: "nowrap" }}><button type="button" className="b q i" aria-label={`Subir ${nome}`} disabled={ocupado || i === 0} onClick={() => mover(i, i - 1)}><Ic n="cima" /></button><button type="button" className="b q i" aria-label={`Descer ${nome}`} disabled={ocupado || i === ids.length - 1} onClick={() => mover(i, i + 1)}><Ic n="baixo" /></button><button type="button" className="b q i" aria-label={`Apagar ${nome}`} onClick={() => setExcluir(c)}><Ic n="lixo" /></button></div>
          </li>
        );
      })}</ol>}
      {sem.length > 0 && <section className="pilha"><h2 style={{ fontSize: 30.3 }}>Partes da história ainda sem capítulo</h2><div className="fila">{sem.map((e) => <a key={e.id} className="b c" href={caminho(livro, "enredo", e.id)}>{e.nome}</a>)}</div></section>}
      {excluir && <Confirmar titulo={`Apagar ${nomeDoCapitulo(excluir, dados.capitulos)}?`} texto={excluir.palavras ? `${palavras(excluir.palavras)} saem do livro. O capítulo fica em Apagados por 30 dias.` : "Este capítulo está sem texto. Se ele já teve algum, fica em Apagados por 30 dias."} acao="Apagar capítulo" fechar={() => setExcluir(null)} sim={() => apagar("capitulos", excluir.id)} />}
    </main>
  );
}
