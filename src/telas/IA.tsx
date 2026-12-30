import { useMemo, useState } from "react";
import { conferir, lerResposta, montarPedido } from "../../compartilhado/pedidoIA.ts";
import type { Item, Modo } from "../../compartilhado/pedidoIA.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho } from "../lib/rota.ts";
import { Ic } from "../pecas/icones.tsx";
import { quantas } from "../pecas/pecas.tsx";

const TIPOS = { novo: "Novo", preenche: "Estava vazio", troca: "Troca o seu texto" };

export function IA() {
  const { dados, executar, avisar } = useLivro();
  const [modo, setModo] = useState<Modo>("organizar");
  const [copiado, setCopiado] = useState("");
  const [resposta, setResposta] = useState("");
  const [erro, setErro] = useState("");
  const [itens, setItens] = useState<(Item & { marcado: boolean })[] | null>(null);
  const [trazidos, setTrazidos] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const pedido = useMemo(() => montarPedido(dados, modo), [dados, modo]);
  const marcados = itens?.filter((i) => i.marcado) ?? [];

  const verificar = (texto: string) => {
    setItens(null);
    setTrazidos(0);
    const lido = lerResposta(texto);
    if (!lido.ok) return setErro(lido.erro);
    const achados = conferir(dados, lido.json);
    if (!achados.length) return setErro("A resposta não traz nada diferente do que o livro já tem. Se você esperava mais, confira se copiou o pedido deste livro.");
    setErro("");
    setItens(achados.map((i) => ({ ...i, marcado: i.tipo !== "troca" })));
  };
  const trazer = async () => {
    setOcupado(true);
    try {
      const { quantos } = await executar<{ quantos: number }>("POST", `/livros/${dados.livro.id}/ia`, { acoes: marcados.map((i) => i.acao) });
      setTrazidos(quantos);
      setItens(null);
      setResposta("");
      setCopiado("");
    } catch {
      return;
    } finally {
      setOcupado(false);
    }
  };
  const desfazer = async () => {
    if (!dados.desfazer) return;
    try {
      const { mantidos } = await executar<{ mantidos: number }>("POST", `/livros/${dados.livro.id}/ia/${dados.desfazer.id}/desfazer`, {});
      setTrazidos(0);
      avisar(mantidos ? `Desfeito. ${quantas(mantidos, "item ficou porque você já mexeu nele", "itens ficaram porque você já mexeu neles")}.` : "Desfeito. O livro voltou a ser como era antes.");
    } catch {
      return;
    }
  };

  return (
    <main className="pagina">
      <div className="pilha" style={{ gap: 10 }}><a className="b q inicio" style={{ marginLeft: -16 }} href={caminho(dados.livro.id, "enredo")}><Ic n="volta" />Enredo</a><h1>Organizar com uma IA</h1><p className="suave" style={{ maxWidth: "38em", fontSize: 18.7 }}>A Lunar junta suas ideias num pedido pronto. Você cola na IA que já usa e traz a resposta de volta.</p></div>
      {(trazidos > 0 || dados.desfazer) && !itens && (
        <div className="convite">
          <b role="status">{trazidos > 0 ? `${quantas(trazidos, "item entrou", "itens entraram")} no livro.` : `Última importação: ${new Date(dados.desfazer!.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.`}</b>
          <div className="fila">{trazidos > 0 && <a className="b p" href={caminho(dados.livro.id, "enredo")}>Ver o enredo</a>}{dados.desfazer && <button type="button" className="b c" onClick={() => void desfazer()}>Desfazer importação</button>}</div>
        </div>
      )}
      <div className="duo" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))", gap: "40px 48px" }}>
        <section className="pilha" style={{ gap: 14 }}>
          <h2>1. Copie o pedido</h2>
          <fieldset style={{ margin: 0, padding: 0, border: 0 }}><legend className="suave" style={{ padding: 0 }}>O que a IA pode fazer</legend>
            <label className="opcao"><input type="radio" name="modo" checked={modo === "organizar"} onChange={() => setModo("organizar")} />Só organizar o que eu escrevi</label>
            <label className="opcao"><input type="radio" name="modo" checked={modo === "sugerir"} onChange={() => setModo("sugerir")} />Organizar e sugerir para o que está vazio</label>
          </fieldset>
          <pre className="pedido" tabIndex={0} id="pedido">{pedido}</pre>
          <div className="fila"><button type="button" className="b p" onClick={() => navigator.clipboard.writeText(pedido).then(() => setCopiado(pedido), () => { getSelection()?.selectAllChildren(document.getElementById("pedido")!); avisar("O pedido está selecionado. Aperte Ctrl+C para copiar."); })}><Ic n={copiado === pedido ? "certo" : "copiar"} />{copiado === pedido ? "Pedido copiado" : "Copiar pedido"}</button><span className="suave cresce" style={{ flexBasis: 200 }}>Suas ideias vão para o site da IA que você escolher.</span></div>
        </section>
        <section className="pilha" style={{ gap: 14 }}>
          <h2>2. Cole a resposta</h2>
          <textarea className="colar" aria-label="Resposta da IA em JSON" value={resposta} onChange={(e) => (setResposta(e.target.value), setErro(""))} placeholder="Cole aqui tudo o que a IA respondeu" spellCheck={false} />
          {erro && <p className="alerta" role="alert">{erro}</p>}
          <div className="fila">
            <button type="button" className="b p" disabled={!resposta.trim()} onClick={() => verificar(resposta)}>Conferir resposta</button>
            <label className="b c" style={{ position: "relative", cursor: "pointer" }}>Abrir arquivo JSON<input type="file" accept=".json,.txt" style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", cursor: "pointer" }} onChange={async (e) => { const arquivo = e.target.files?.[0]; e.target.value = ""; if (!arquivo) return; const texto = await arquivo.text(); setResposta(texto); verificar(texto); }} /></label>
          </div>
        </section>
      </div>
      {itens && (
        <section className="pilha">
          <h2>3. Escolha o que entra no livro</h2>
          <p className="suave">O que você escreveu só muda se você marcar.</p>
          <ul className="linhas">
            {itens.map((i, k) => (
              <li key={k}><label className="item-ia"><input type="checkbox" checked={i.marcado} onChange={() => setItens(itens.map((x, j) => (j === k ? { ...x, marcado: !x.marcado } : x)))} style={{ marginTop: 3 }} />
                <span><span><b>{i.onde}</b><br /><span className="suave">{TIPOS[i.tipo]}{i.sugestao ? ", sugestão da IA" : ""}</span></span><span className="serif">{i.texto}{i.antes && <span className="suave" style={{ display: "block" }}>Hoje está assim: {i.antes}</span>}</span></span>
              </label></li>
            ))}
          </ul>
          <button type="button" className="b p g inicio" disabled={!marcados.length || ocupado} onClick={() => void trazer()}>{`Trazer ${quantas(marcados.length, "item", "itens")} para o livro`}</button>
        </section>
      )}
    </main>
  );
}
