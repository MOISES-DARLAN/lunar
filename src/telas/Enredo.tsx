import { useState } from "react";
import { FASES, faseDaEtapa, papeisQueFaltam, preencher } from "../../compartilhado/jornada.ts";
import type { Etapa } from "../../compartilhado/tipos.ts";
import { adiantar } from "../lib/guardados.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Estrelas, Trilha } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { Lua } from "../pecas/LuaViva.tsx";
import { Area, CHEIA, Campo, Confirmar, Janela, Ligados, Mais, PedirNome, nomeDoCapitulo, quantas, resumir, useOcupado } from "../pecas/pecas.tsx";

const ATOS = [[1, "Início"], [2, "Meio"], [3, "Fim"]] as const;

export function Enredo({ id }: { id: string | null }) {
  const { dados } = useLivro();
  const livro = dados.livro.id;
  const { etapas } = dados;
  const [primeira] = useState(() => etapas.find((e) => !e.pulada && faseDaEtapa(e.id, dados) === 0)?.id);
  const atual = etapas.find((e) => e.id === (id ?? primeira)) ?? etapas[0];
  const [criando, setCriando] = useState(false);
  const atos = ATOS.map(([ato, nome]) => ({ nome, n: etapas.filter((e) => e.ato === ato).length })).filter((a) => a.n);
  return (
    <main>
      <section className="ceu escuro enredo">
        <Estrelas />
        <div className="fila pontas"><h1>Enredo</h1><div className="legenda">{FASES.map((f, i) => <span key={f}><Lua cheia={CHEIA[i as 0]} />{f}</span>)}</div><a className="b c" href={caminho(livro, "ia")}>Organizar com uma IA</a></div>
        {etapas.length > 0 && <div data-guia="luas"><div className="atos" style={{ gridTemplateColumns: atos.map((a) => `${a.n}fr`).join(" ") }}>{atos.map((a) => <span key={a.nome}>{a.nome}</span>)}</div>
          <Trilha atual={atual?.id} abrir={(e) => ir(caminho(livro, "enredo", e))} paradas={etapas.map((e) => ({ id: e.id, nome: e.nome, altura: e.altura, pulada: Boolean(e.pulada), cheia: CHEIA[faseDaEtapa(e.id, dados)], fase: FASES[faseDaEtapa(e.id, dados)] }))} /></div>}
      </section>
      {atual ? <Detalhe key={atual.id} etapa={atual} novaEtapa={() => setCriando(true)} /> : <div className="pagina"><div className="vazio"><h2>Este enredo está sem etapas</h2><button type="button" className="b p" onClick={() => setCriando(true)}>Nova etapa</button></div></div>}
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
      <label className="campo">Parte da história<select value={ato} onChange={(e) => setAto(Number(e.target.value))}>{ATOS.map(([n, nome]) => <option key={n} value={n}>{nome}</option>)}</select></label>
      {atual?.ato === ato && <p className="suave">Entra logo depois de {atual.nome}.</p>}
    </PedirNome>
  );
}

function Detalhe({ etapa, novaEtapa }: { etapa: Etapa; novaEtapa: () => void }) {
  const { dados, mudar, criar, ligar, executar } = useLivro();
  const [janela, setJanela] = useState<"editar" | "juntar" | null>(null);
  const [ocupado, fazer] = useOcupado();
  const livro = dados.livro.id;
  const perguntas = dados.perguntas.filter((p) => p.etapa_id === etapa.id);
  const faltam = papeisQueFaltam(perguntas.map((p) => p.texto), dados);
  const ligados = dados.capitulos.filter((c) => dados.capitulo_etapa.some((l) => l.capitulo_id === c.id && l.etapa_id === etapa.id));
  const outros = dados.capitulos.filter((c) => !ligados.includes(c));
  const seguinte = dados.etapas[dados.etapas.indexOf(etapa) + 1];
  const papel = (id: string | null) => dados.papeis.find((p) => p.id === id)?.nome;
  const etapasDo = (c: string) => dados.capitulo_etapa.filter((l) => l.capitulo_id === c).map((l) => l.etapa_id);
  const temRoteiro = Boolean(etapa.notas.trim()) || perguntas.some((p) => p.resposta.trim());
  const escrever = () => fazer(async () => {
    const capitulo = await criar("capitulos", { titulo: "" });
    await ligar("capitulo_etapa", capitulo, [etapa.id]);
    ir(caminho(livro, "escrever", capitulo));
  });
  return (
    <div className="corpo">
      <div className="pilha" style={{ gap: 34 }}>
        <div><h2>{etapa.nome}</h2>{etapa.explica.trim() && <p style={{ marginTop: 12, maxWidth: "38em", fontSize: 17.8, color: "var(--texto2)" }}>{preencher(etapa.explica, dados)}</p>}</div>
        {etapa.pulada ? <div className="convite"><b>Você pulou esta etapa</b><p>O que já foi escrito nela continua guardado.</p><button type="button" className="b c" onClick={() => mudar("etapas", etapa.id, { pulada: 0 })}>Voltar a usar</button></div> : null}
        {perguntas.map((p, i) => <label key={p.id} className="perg" data-guia={i === 0 ? "pergunta" : undefined}><b>{preencher(p.texto, dados)}</b><textarea value={p.resposta} onChange={(e) => mudar("perguntas", p.id, { resposta: e.target.value })} placeholder="Ainda não sei" spellCheck /></label>)}
        {faltam.map((p) => <div key={p.id} className="convite" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}><b>Falta alguém: {p.nome.toLocaleLowerCase("pt-BR")}</b><a className="b c" href={caminho(livro, "personagens", `novo-${p.id}`)}><Ic n="mais" />Criar agora</a></div>)}
        <label className="perg"><b>Notas</b><textarea value={etapa.notas} onChange={(e) => mudar("etapas", etapa.id, { notas: e.target.value })} placeholder="O que mais precisa acontecer aqui?" spellCheck /></label>
      </div>
      <aside className="pilha" style={{ gap: 34 }}>
        <div className="convite" data-guia="capitulo">
          <b>{ligados.length ? "O capítulo desta parte" : temRoteiro ? "Já dá para escrever esta parte" : "Quer escrever esta parte?"}</b>
          {ligados.map((c) => <a key={c.id} className="b p" style={{ maxWidth: "100%", whiteSpace: "normal" }} href={caminho(livro, "escrever", c.id)} {...adiantar(c.id)}>{nomeDoCapitulo(c, dados.capitulos)}<Ic n="seta" /></a>)}
          <button type="button" className={ligados.length ? "b c" : "b p"} disabled={ocupado} onClick={() => void escrever()}>{ligados.length ? "Escrever outro" : "Escrever capítulo"}{!ligados.length && <Ic n="seta" />}</button>
          {outros.length > 0 && <select aria-label="Ligar a um capítulo que já existe" value="" onChange={(e) => e.target.value && void ligar("capitulo_etapa", e.target.value, [...etapasDo(e.target.value), etapa.id]).catch(() => {})}><option value="">Usar um que já existe</option>{outros.map((c) => <option key={c.id} value={c.id}>{nomeDoCapitulo(c, dados.capitulos)}</option>)}</select>}
        </div>
        <Ligados titulo="Quem aparece" tipo="pessoa" todos={dados.personagens.map((p) => ({ ...p, detalhe: papel(p.papel_id) }))} escolhidos={dados.etapa_personagem.filter((l) => l.etapa_id === etapa.id).map((l) => l.personagem_id)} endereco={(x) => caminho(livro, "personagens", x)} mudar={(ids) => void ligar("etapa_personagem", etapa.id, ids).catch(() => {})} vazio={<a className="b q" style={{ marginLeft: -16 }} href={caminho(livro, "personagens")}><Ic n="mais" />Criar personagem</a>} />
        <Ligados titulo="Onde acontece" tipo="lugar" todos={dados.lugares.map((l) => ({ ...l, detalhe: resumir(l.descricao, 44) }))} escolhidos={dados.etapa_lugar.filter((l) => l.etapa_id === etapa.id).map((l) => l.lugar_id)} endereco={(x) => caminho(livro, "lugares", x)} mudar={(ids) => void ligar("etapa_lugar", etapa.id, ids).catch(() => {})} vazio={<a className="b q" style={{ marginLeft: -16 }} href={caminho(livro, "lugares")}><Ic n="mais" />Criar lugar</a>} />
        <Mais lado="esq" classe="b c" opcoes={[!etapa.pulada && { icone: "seta", nome: "Pular esta etapa", fazer: () => mudar("etapas", etapa.id, { pulada: 1 }) }, { icone: "lapis", nome: "Renomear ou mover", fazer: () => setJanela("editar") }, seguinte && { icone: "ligar", nome: "Juntar com a próxima", fazer: () => setJanela("juntar") }, { icone: "mais", nome: "Nova etapa", fazer: novaEtapa }]}>Ajustar etapa<Ic n="pontos" /></Mais>
      </aside>
      {janela === "editar" && <Editar etapa={etapa} fechar={() => setJanela(null)} />}
      {janela === "juntar" && seguinte && <Confirmar titulo={`Juntar ${etapa.nome} com ${seguinte.nome}?`} texto="As duas viram uma etapa só, com as perguntas, respostas, personagens, lugares e capítulos de ambas. Não dá para separar depois." acao="Juntar etapas" fechar={() => setJanela(null)} sim={() => executar("POST", `/etapas/${etapa.id}/juntar`, {})} />}
    </div>
  );
}

function Editar({ etapa, fechar }: { etapa: Etapa; fechar: () => void }) {
  const { dados, mudar, mudarJa, criar, apagar, ordenar } = useLivro();
  const [pergunta, setPergunta] = useState("");
  const [excluir, setExcluir] = useState<"etapa" | { id: string } | null>(null);
  const [ocupado, fazer] = useOcupado();
  const perguntas = dados.perguntas.filter((p) => p.etapa_id === etapa.id);
  const ids = dados.etapas.map((e) => e.id);
  const lugar = ids.indexOf(etapa.id);
  const mover = (passo: 1 | -1) => fazer(async () => {
    if (dados.etapas[lugar + passo]?.ato === etapa.ato) {
      const nova = [...ids];
      [nova[lugar], nova[lugar + passo]] = [nova[lugar + passo], nova[lugar]];
      return ordenar("etapas", nova);
    }
    await mudarJa("etapas", etapa.id, { ato: etapa.ato + passo });
    await ordenar("etapas", ids);
  });
  if (excluir === "etapa") return <Confirmar titulo={`Apagar ${etapa.nome}?`} texto={`Vão junto ${quantas(perguntas.length, "pergunta", "perguntas")} e as respostas. Os capítulos continuam. Se quiser só tirar do caminho, use Pular esta etapa.`} acao="Apagar etapa" fechar={() => setExcluir(null)} sim={async () => { await apagar("etapas", etapa.id); fechar(); }} />;
  if (excluir) {
    const alvo = perguntas.find((p) => p.id === excluir.id);
    return <Confirmar titulo="Apagar esta pergunta?" texto={alvo?.resposta.trim() ? `A resposta vai junto: ${alvo.resposta}` : alvo ? preencher(alvo.texto, dados) : ""} acao="Apagar pergunta" fechar={() => setExcluir(null)} sim={() => apagar("perguntas", excluir.id)} />;
  }
  return (
    <Janela titulo="Ajustar etapa" fechar={fechar} larga>
      <Campo rotulo="Nome da etapa" valor={etapa.nome} mudar={(nome) => mudar("etapas", etapa.id, { nome })} limite={300} />
      <div className="fila"><b style={{ marginRight: "auto" }}>{ATOS[etapa.ato - 1][1]}, etapa {lugar + 1} de {ids.length}</b><button type="button" className="b c" disabled={ocupado || (lugar === 0 && etapa.ato === 1)} onClick={() => void mover(-1)}><Ic n="volta" />Antes</button><button type="button" className="b c" disabled={ocupado || (lugar === ids.length - 1 && etapa.ato === 3)} onClick={() => void mover(1)}>Depois<Ic n="seta" /></button></div>
      <Area rotulo="O que acontece nesta parte" valor={etapa.explica} mudar={(explica) => mudar("etapas", etapa.id, { explica })} />
      <div className="pilha" style={{ gap: 12 }}>
        <h3>Perguntas</h3>
        {perguntas.map((p) => <div key={p.id} className="campo" style={{ flexDirection: "row", alignItems: "center" }}><input type="text" aria-label="Pergunta" value={p.texto} onChange={(e) => mudar("perguntas", p.id, { texto: e.target.value })} /><button type="button" className="b q i" aria-label="Apagar pergunta" onClick={() => setExcluir({ id: p.id })}><Ic n="lixo" /></button></div>)}
        <form className="campo" style={{ flexDirection: "row", alignItems: "center" }} onSubmit={(e) => { e.preventDefault(); if (pergunta.trim()) void fazer(async () => { await criar("perguntas", { etapa_id: etapa.id, texto: pergunta.trim() }); setPergunta(""); }); }}><input type="text" aria-label="Nova pergunta" value={pergunta} onChange={(e) => setPergunta(e.target.value)} placeholder="Nova pergunta" /><button className="b c i" aria-label="Incluir pergunta" disabled={!pergunta.trim() || ocupado}><Ic n="mais" /></button></form>
        {perguntas.some((p) => p.texto.includes("{")) && <p className="suave">Palavras entre chaves, como {"{heroi}"}, viram o nome do personagem com esse papel.</p>}
      </div>
      <div className="fila pontas"><button type="button" className="b p" onClick={() => { if (!etapa.nome.trim()) mudar("etapas", etapa.id, { nome: "Sem nome" }); fechar(); }}>Concluir</button><button type="button" className="b q" onClick={() => setExcluir("etapa")}><Ic n="lixo" />Apagar etapa</button></div>
    </Janela>
  );
}
