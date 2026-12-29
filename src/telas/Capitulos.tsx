import { useState } from "react";
import { FASES, faseDoCapitulo } from "../../compartilhado/jornada.ts";
import type { Capitulo } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Confirmar, Lua, Seta, nomeDoCapitulo, palavras } from "../pecas/pecas.tsx";

export function Capitulos() {
  const { dados, criar, ordenar, apagar } = useLivro();
  const [excluir, setExcluir] = useState<Capitulo | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const livro = dados.livro.id;
  const ids = dados.capitulos.map((c) => c.id);
  const fazer = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    await acao().catch(() => {});
    setOcupado(false);
  };
  const mover = (i: number, j: number) => {
    const nova = [...ids];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    void fazer(() => ordenar("capitulos", nova));
  };
  const etapasDe = (id: string) => dados.etapas.filter((e) => dados.capitulo_etapa.some((l) => l.capitulo_id === id && l.etapa_id === e.id)).map((e) => e.nome).join(", ");
  const sem = dados.etapas.filter((e) => !e.pulada && !dados.capitulo_etapa.some((l) => l.etapa_id === e.id));
  return (
    <main className="pagina">
      <div className="fila pontas"><h1>Capítulos</h1><button type="button" className="principal" disabled={ocupado} onClick={() => void fazer(async () => ir(caminho(livro, "escrever", await criar("capitulos", { titulo: "" }))))}>Novo capítulo</button></div>
      {dados.capitulos.length === 0 && <div className="vazio"><h2>Nenhum capítulo ainda</h2><p>Comece por qualquer parte da história. A ordem pode mudar depois.</p></div>}
      {dados.capitulos.length > 0 && (
        <ol className="linhas">
          {dados.capitulos.map((c, i) => {
            const fase = faseDoCapitulo(c.id, dados);
            return (
              <li key={c.id}>
                <Lua fase={fase} muda />
                <div className="cresce"><a href={caminho(livro, "escrever", c.id)} style={{ font: "700 24px/1.2 var(--livro)", color: "var(--tinta)", textDecoration: "none", overflowWrap: "anywhere" }}>{nomeDoCapitulo(c, dados.capitulos)}</a><div className="suave">{etapasDe(c.id) || "Nenhuma etapa ligada"}</div></div>
                <div style={{ flex: "0 0 130px" }}><b>{FASES[fase]}</b><div className="suave">{palavras(c.palavras)}</div></div>
                <div className="fila" style={{ gap: 6 }}>
                  <button type="button" className="quadrado" aria-label={`Subir ${c.titulo || "capítulo"}`} disabled={ocupado || i === 0} onClick={() => mover(i, i - 1)}><Seta sentido="cima" /></button>
                  <button type="button" className="quadrado" aria-label={`Descer ${c.titulo || "capítulo"}`} disabled={ocupado || i === ids.length - 1} onClick={() => mover(i, i + 1)}><Seta sentido="baixo" /></button>
                </div>
                <button type="button" className="simples" onClick={() => setExcluir(c)}>Apagar</button>
              </li>
            );
          })}
        </ol>
      )}
      {sem.length > 0 && (
        <section className="bloco"><h2>Etapas do enredo ainda sem capítulo</h2><div className="fila" style={{ gap: 8 }}>{sem.map((e) => <a key={e.id} className="segundo" href={caminho(livro, "enredo", e.id)}>{e.nome}</a>)}</div></section>
      )}
      {excluir && <Confirmar titulo={`Apagar o capítulo ${nomeDoCapitulo(excluir, dados.capitulos)}?`} texto={excluir.palavras ? `${palavras(excluir.palavras)} saem do livro. Uma cópia fica guardada em Cópias de segurança.` : "Este capítulo ainda não tem texto."} acao="Apagar capítulo" fechar={() => setExcluir(null)} sim={() => apagar("capitulos", excluir.id)} />}
    </main>
  );
}
