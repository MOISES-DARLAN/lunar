import { useState } from "react";
import { FASES, faseDaEtapa, papeisQueFaltam, preencher } from "../../compartilhado/jornada.ts";
import type { Fase } from "../../compartilhado/jornada.ts";
import type { Etapa } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Area, Campo, Confirmar, Etiquetas, Janela, Lua, PedirNome, nomeDoCapitulo, quantas } from "../pecas/pecas.tsx";

const ATOS = [[1, "Início"], [2, "Meio"], [3, "Fim"]] as const;

export function Enredo({ id }: { id: string | null }) {
  const { dados } = useLivro();
  const livro = dados.livro.id;
  const etapas = dados.etapas;
  const atual = etapas.find((e) => e.id === id) ?? etapas.find((e) => !e.pulada && faseDaEtapa(e.id, dados) === 0) ?? etapas[0];
  const [criando, setCriando] = useState(false);
  const atos = ATOS.map(([ato, nome]) => ({ nome, quantas: etapas.filter((e) => e.ato === ato).length })).filter((a) => a.quantas);
  const topo = (e: Etapa) => Math.min(92, Math.max(0, e.altura));
  return (
    <main>
      <section className="ceu">
        <div className="fila pontas">
          <h1>Enredo</h1>
          <div className="legenda">{FASES.map((f, i) => <span key={f}><Lua fase={i as Fase} tamanho={20} muda />{f}</span>)}</div>
          <a className="segundo" href={caminho(livro, "ia")}>Organizar com uma IA</a>
        </div>
        {etapas.length > 0 && (
          <div className="trilho" data-guia="luas">
            <div style={{ minWidth: etapas.length * 84 }}>
              <div className="atos" style={{ gridTemplateColumns: atos.map((a) => `${a.quantas}fr`).join(" ") }}>{atos.map((a) => <div key={a.nome}>{a.nome}</div>)}</div>
              <div style={{ position: "relative" }}>
                <svg className="curva" viewBox={`0 0 ${etapas.length * 100} 206`} preserveAspectRatio="none" aria-hidden="true"><polyline points={etapas.map((e, i) => `${50 + i * 100},${topo(e) + 28}`).join(" ")} fill="none" stroke="#5C8C94" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
                <div className="luas" style={{ gridTemplateColumns: `repeat(${etapas.length}, minmax(0, 1fr))` }}>
                  {etapas.map((e) => (
                    <button key={e.id} type="button" aria-pressed={e === atual} className={e.pulada ? "pulada" : undefined} style={{ marginTop: topo(e) + 4 }} onClick={() => ir(caminho(livro, "enredo", e.id))}>
                      <Lua fase={faseDaEtapa(e.id, dados)} tamanho={48} marcada={e === atual} /><span>{e.nome}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
      {atual ? <Detalhe key={atual.id} etapa={atual} novaEtapa={() => setCriando(true)} /> : (
        <div className="pagina"><div className="vazio"><h2>Este enredo está sem etapas</h2><button type="button" className="principal" onClick={() => setCriando(true)}>Nova etapa</button></div></div>
      )}
      {criando && <NovaEtapa atual={atual} fechar={() => setCriando(false)} />}
    </main>
  );
}

function NovaEtapa({ atual, fechar }: { atual: Etapa | undefined; fechar: () => void }) {
  const { dados, criar, ordenar } = useLivro();
  const [ato, setAto] = useState<number>(atual?.ato ?? 1);
  return (
    <PedirNome titulo="Nova etapa" rotulo="Nome" exemplo="O segredo revelado" acao="Criar etapa" fechar={fechar} criar={async (nome) => {
      const nova = await criar("etapas", { nome, ato });
      if (atual && atual.ato === ato) await ordenar("etapas", dados.etapas.flatMap((e) => (e.id === atual.id ? [e.id, nova] : [e.id])));
      ir(caminho(dados.livro.id, "enredo", nova));
    }}>
      <label className="campo"><span>Parte da história</span><select value={ato} onChange={(e) => setAto(Number(e.target.value))}>{ATOS.map(([n, nome]) => <option key={n} value={n}>{nome}</option>)}</select></label>
      {atual?.ato === ato && <p className="suave">Entra logo depois de {atual.nome}.</p>}
    </PedirNome>
  );
}

function Detalhe({ etapa, novaEtapa }: { etapa: Etapa; novaEtapa: () => void }) {
  const { dados, mudar, criar, ligar, executar } = useLivro();
  const [janela, setJanela] = useState<"editar" | "juntar" | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const livro = dados.livro.id;
  const perguntas = dados.perguntas.filter((p) => p.etapa_id === etapa.id);
  const faltam = papeisQueFaltam(perguntas.map((p) => p.texto), dados);
  const ligados = dados.capitulos.filter((c) => dados.capitulo_etapa.some((l) => l.capitulo_id === c.id && l.etapa_id === etapa.id));
  const outros = dados.capitulos.filter((c) => !ligados.includes(c));
  const seguinte = dados.etapas[dados.etapas.indexOf(etapa) + 1];
  const etapasDo = (capitulo: string) => dados.capitulo_etapa.filter((l) => l.capitulo_id === capitulo).map((l) => l.etapa_id);
  const escrever = async () => {
    setOcupado(true);
    try {
      const capitulo = await criar("capitulos", { titulo: "" });
      await ligar("capitulo_etapa", capitulo, [etapa.id]);
      ir(caminho(livro, "escrever", capitulo));
    } catch {
      setOcupado(false);
    }
  };
  return (
    <div className="pagina">
      <div className="colunas">
        <div className="pilha">
          <h2 style={{ fontSize: 34 }}>{etapa.nome}</h2>
          {etapa.pulada ? <div className="bloco"><p>Você pulou esta etapa. O que já foi escrito nela continua guardado.</p><button type="button" className="segundo inicio" onClick={() => mudar("etapas", etapa.id, { pulada: 0 })}>Voltar a usar esta etapa</button></div> : null}
          {etapa.explica.trim() && <details><summary>O que acontece nesta parte</summary><p className="texto2" style={{ marginTop: 6, maxWidth: "62ch" }}>{preencher(etapa.explica, dados)}</p></details>}
          {perguntas.map((p, i) => <div key={p.id} data-guia={i === 0 ? "pergunta" : undefined}><Area rotulo={preencher(p.texto, dados)} valor={p.resposta} mudar={(resposta) => mudar("perguntas", p.id, { resposta })} exemplo="Ainda não sei" /></div>)}
          {faltam.map((p) => (
            <div key={p.id} className="fila pontas" style={{ padding: "16px 20px", borderRadius: 4, background: "var(--lilas)" }}><span>Este livro ainda não tem {p.nome.toLocaleLowerCase("pt-BR")}.</span><a className="segundo" href={caminho(livro, "personagens", `novo-${p.id}`)}>Criar {p.nome.toLocaleLowerCase("pt-BR")}</a></div>
          ))}
          <Area rotulo="Notas" valor={etapa.notas} mudar={(notas) => mudar("etapas", etapa.id, { notas })} exemplo="O que mais precisa acontecer aqui?" />
        </div>
        <aside className="pilha" style={{ gap: 26 }}>
          <Etiquetas titulo="Quem aparece" tipo="pessoa" todos={dados.personagens} escolhidos={dados.etapa_personagem.filter((l) => l.etapa_id === etapa.id).map((l) => l.personagem_id)} endereco={(x) => caminho(livro, "personagens", x)} mudar={(ids) => void ligar("etapa_personagem", etapa.id, ids).catch(() => {})} />
          <Etiquetas titulo="Onde acontece" tipo="lugar" todos={dados.lugares} escolhidos={dados.etapa_lugar.filter((l) => l.etapa_id === etapa.id).map((l) => l.lugar_id)} endereco={(x) => caminho(livro, "lugares", x)} mudar={(ids) => void ligar("etapa_lugar", etapa.id, ids).catch(() => {})} />
          <div className="pilha junto" data-guia="capitulo">
            <h3>Capítulo</h3>
            {ligados.map((c) => <a key={c.id} href={caminho(livro, "escrever", c.id)} className="escrito">{nomeDoCapitulo(c, dados.capitulos)}</a>)}
            <button type="button" className={ligados.length ? "segundo inicio" : "principal inicio"} disabled={ocupado} onClick={() => void escrever()}>{ligados.length ? "Escrever outro capítulo" : "Escrever capítulo"}</button>
            {outros.length > 0 && (
              <select aria-label="Ligar a um capítulo que já existe" value="" onChange={(e) => e.target.value && void ligar("capitulo_etapa", e.target.value, [...etapasDo(e.target.value), etapa.id]).catch(() => {})}>
                <option value="">Ligar a um capítulo que já existe</option>{outros.map((c) => <option key={c.id} value={c.id}>{nomeDoCapitulo(c, dados.capitulos)}</option>)}
              </select>
            )}
          </div>
          <div className="fila" style={{ gap: "0 20px", paddingTop: 16, borderTop: "1px solid var(--linha)" }}>
            {!etapa.pulada && <button type="button" className="simples" onClick={() => mudar("etapas", etapa.id, { pulada: 1 })}>Pular esta etapa</button>}
            <button type="button" className="simples" onClick={() => setJanela("editar")}>Renomear ou mover</button>
            {seguinte && <button type="button" className="simples" onClick={() => setJanela("juntar")}>Juntar com a próxima</button>}
            <button type="button" className="simples" onClick={novaEtapa}>Nova etapa</button>
          </div>
        </aside>
      </div>
      {janela === "editar" && <Editar etapa={etapa} fechar={() => setJanela(null)} />}
      {janela === "juntar" && seguinte && <Confirmar titulo={`Juntar ${etapa.nome} com ${seguinte.nome}?`} texto="As duas viram uma etapa só, com as perguntas, respostas, personagens, lugares e capítulos de ambas. Não dá para separar depois." acao="Juntar etapas" fechar={() => setJanela(null)} sim={() => executar("POST", `/etapas/${etapa.id}/juntar`, {})} />}
    </div>
  );
}

function Editar({ etapa, fechar }: { etapa: Etapa; fechar: () => void }) {
  const { dados, mudar, criar, apagar, ordenar, executar } = useLivro();
  const [pergunta, setPergunta] = useState("");
  const [excluir, setExcluir] = useState<{ tipo: "etapa" } | { tipo: "pergunta"; id: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const perguntas = dados.perguntas.filter((p) => p.etapa_id === etapa.id);
  const ids = dados.etapas.map((e) => e.id);
  const lugar = ids.indexOf(etapa.id);
  const fazer = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    await acao().catch(() => {});
    setOcupado(false);
  };
  const mover = (passo: 1 | -1) => fazer(async () => {
    const vizinha = dados.etapas[lugar + passo];
    if (vizinha && vizinha.ato === etapa.ato) {
      const nova = [...ids];
      [nova[lugar], nova[lugar + passo]] = [nova[lugar + passo], nova[lugar]];
      return ordenar("etapas", nova);
    }
    await executar("PATCH", `/itens/etapas/${etapa.id}`, { ato: etapa.ato + passo });
    await ordenar("etapas", ids);
  });
  if (excluir) {
    const alvo = excluir.tipo === "pergunta" ? perguntas.find((p) => p.id === excluir.id) : null;
    return excluir.tipo === "etapa"
      ? <Confirmar titulo={`Apagar ${etapa.nome}?`} texto={`Vão junto ${quantas(perguntas.length, "pergunta", "perguntas")} e as respostas. Os capítulos continuam. Se quiser só tirar do caminho, use Pular esta etapa.`} acao="Apagar etapa" fechar={() => setExcluir(null)} sim={async () => { await apagar("etapas", etapa.id); fechar(); }} />
      : <Confirmar titulo="Apagar esta pergunta?" texto={alvo?.resposta.trim() ? `A resposta vai junto: ${alvo.resposta}` : (alvo ? preencher(alvo.texto, dados) : "")} acao="Apagar pergunta" fechar={() => setExcluir(null)} sim={() => apagar("perguntas", excluir.id)} />;
  }
  return (
    <Janela titulo="Renomear ou mover" fechar={fechar}>
      <Campo rotulo="Nome da etapa" valor={etapa.nome} mudar={(nome) => mudar("etapas", etapa.id, { nome })} limite={300} />
      <div className="fila"><b>{ATOS[etapa.ato - 1][1]}, etapa {lugar + 1} de {ids.length}</b>
        <button type="button" className="segundo" disabled={ocupado || (lugar === 0 && etapa.ato === 1)} onClick={() => void mover(-1)}>Mover para antes</button>
        <button type="button" className="segundo" disabled={ocupado || (lugar === ids.length - 1 && etapa.ato === 3)} onClick={() => void mover(1)}>Mover para depois</button>
      </div>
      <Area rotulo="O que acontece nesta parte" valor={etapa.explica} mudar={(explica) => mudar("etapas", etapa.id, { explica })} />
      <div className="pilha junto">
        <h3>Perguntas</h3>
        {perguntas.map((p) => <div key={p.id} className="fila" style={{ flexWrap: "nowrap" }}><input type="text" aria-label="Pergunta" value={p.texto} onChange={(e) => mudar("perguntas", p.id, { texto: e.target.value })} /><button type="button" className="simples" onClick={() => setExcluir({ tipo: "pergunta", id: p.id })}>Apagar</button></div>)}
        <form className="fila" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); if (pergunta.trim()) void fazer(async () => { await criar("perguntas", { etapa_id: etapa.id, texto: pergunta.trim() }); setPergunta(""); }); }}>
          <input type="text" aria-label="Nova pergunta" value={pergunta} onChange={(e) => setPergunta(e.target.value)} placeholder="Nova pergunta" /><button className="segundo" disabled={!pergunta.trim() || ocupado}>Incluir</button>
        </form>
        {perguntas.some((p) => p.texto.includes("{")) && <p className="suave">Palavras entre chaves, como {"{heroi}"}, viram o nome do personagem com esse papel.</p>}
      </div>
      <div className="fila pontas"><button type="button" className="principal" onClick={() => { if (!etapa.nome.trim()) mudar("etapas", etapa.id, { nome: "Sem nome" }); fechar(); }}>Concluir</button><button type="button" className="simples" onClick={() => setExcluir({ tipo: "etapa" })}>Apagar etapa</button></div>
    </Janela>
  );
}
