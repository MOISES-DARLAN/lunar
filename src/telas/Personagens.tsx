import { useState } from "react";
import { CAMPOS_DO_PERSONAGEM } from "../../compartilhado/tipos.ts";
import type { CampoDoPersonagem, Personagem, Relacao } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Rosto } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { Area, Campo, Confirmar, EscolherImagem, Escrito, Janela, Ligados, Mais, Nome, PedirNome, quantas, resumir, useOcupado } from "../pecas/pecas.tsx";

const EXEMPLOS: Record<CampoDoPersonagem, string> = { quem: "Quem é essa pessoa, antes de tudo começar?", aparencia: "O que se nota primeiro?", personalidade: "Como age quando ninguém está olhando?", quer: "O que faria essa pessoa sair de casa?", teme: "O que tira o sono?", segredo: "O que ninguém pode descobrir?", historia: "O que aconteceu antes da primeira página?" };

export function Personagens({ id }: { id: string | null }) {
  const { dados, criar } = useLivro();
  const papelPedido = id?.startsWith("novo-") ? id.slice(5) : null;
  const [criando, setCriando] = useState(Boolean(papelPedido));
  const [papel, setPapel] = useState(papelPedido ?? "");
  const atual = dados.personagens.find((p) => p.id === id) ?? dados.personagens[0];
  const novo = () => (setPapel(""), setCriando(true));
  return (
    <main>
      {atual ? (
        <>
          <nav className="elenco" aria-label="Personagens">{dados.personagens.map((p) => <a key={p.id} href={caminho(dados.livro.id, "personagens", p.id)} aria-current={p === atual ? "page" : undefined}><Rosto pessoa={p} />{p.nome || "Sem nome"}</a>)}<button type="button" onClick={novo}><span className="rosto mais-um"><Ic n="mais" /></span>Novo</button></nav>
          <Ficha key={atual.id} p={atual} />
        </>
      ) : <div className="pagina"><h1>Personagens</h1><div className="vazio"><h2>Quem vive nesta história?</h2><p>Comece por quem você já imagina, mesmo que seja só um nome.</p><button type="button" className="b p" onClick={novo}><Ic n="mais" />Criar personagem</button></div></div>}
      {criando && (
        <PedirNome titulo="Novo personagem" rotulo="Nome" exemplo="Pode ser provisório" acao="Criar personagem" fechar={() => setCriando(false)} criar={async (nome) => ir(caminho(dados.livro.id, "personagens", await criar("personagens", { nome, papel_id: papel || null })))}>
          <label className="campo">Papel na história<select value={papel} onChange={(e) => setPapel(e.target.value)}><option value="">Decidir depois</option>{dados.papeis.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
        </PedirNome>
      )}
    </main>
  );
}

function Ficha({ p }: { p: Personagem }) {
  const { dados, mudar, apagar, criar, ligar, avisar } = useLivro();
  const [ligando, setLigando] = useState<Relacao | "nova" | null>(null);
  const [excluir, setExcluir] = useState(false);
  const [papeis, setPapeis] = useState(false);
  const relacoes = dados.relacoes.filter((r) => r.a_id === p.id || r.b_id === p.id);
  const campo = (nome: string) => (valor: string) => mudar("personagens", p.id, { [nome]: valor });
  const casas = dados.personagem_lugar.filter((l) => l.personagem_id === p.id).map((l) => l.lugar_id);
  const outros = CAMPOS_DO_PERSONAGEM.filter(([c]) => c !== "quem" && c !== "segredo");
  return (
    <div className="pessoa">
      <header>
        <EscolherImagem livroId={dados.livro.id} descricao={p.nome} avisar={avisar} mudar={(imagem_id) => mudar("personagens", p.id, { imagem_id })}>{(ocupado) => <><Rosto grande pessoa={p} /><span className="troca-foto"><Ic n={ocupado ? "relogio" : "imagem"} /></span></>}</EscolherImagem>
        <div>
          <select className="leve" style={{ minHeight: 40, marginBottom: 12, borderRadius: 20, backgroundColor: p.papel_id ? "var(--lua)" : undefined }} aria-label="Papel na história" value={p.papel_id ?? ""} onChange={(e) => (e.target.value === "editar" ? setPapeis(true) : mudar("personagens", p.id, { papel_id: e.target.value || null }))}><option value="">Sem papel</option>{dados.papeis.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}<option value="editar">Criar ou mudar papéis…</option></select>
          <Nome rotulo="Nome do personagem" valor={p.nome} mudar={campo("nome")} vazio="Sem nome" />
          <Escrito rotulo="Quem é" valor={p.quem} mudar={campo("quem")} exemplo={EXEMPLOS.quem} />
        </div>
        <Mais rotulo="Opções do personagem" classe="b c i" opcoes={[p.imagem_id && { icone: "imagem", nome: "Tirar imagem", fazer: () => mudar("personagens", p.id, { imagem_id: null }) }, { icone: "lixo", nome: "Apagar personagem", fazer: () => setExcluir(true) }]} />
      </header>
      <section className="pilha">
        <div className="fila pontas"><h2 style={{ fontSize: 34 }}>Família e relações</h2>{dados.personagens.length > 1 && <button type="button" className="b c" onClick={() => setLigando("nova")}><Ic n="ligar" />Ligar a alguém</button>}</div>
        {dados.personagens.length < 2 && <p className="suave">Crie outro personagem para poder ligar os dois.</p>}
        {relacoes.length > 0 && <div className="lacos">{relacoes.map((r) => {
          const outro = dados.personagens.find((x) => x.id === (r.a_id === p.id ? r.b_id : r.a_id));
          return outro && <button key={r.id} type="button" className="laco" aria-label={`Editar ligação com ${outro.nome}`} onClick={() => setLigando(r)}><Rosto pessoa={outro} /><span><b style={{ fontSize: 21 }}>{outro.nome}</b><br /><span className="suave">{(r.a_id === p.id ? r.b_e : r.a_e) || "Sem parentesco"}</span></span>{r.texto.trim() && <p>{r.texto}</p>}</button>;
        })}</div>}
      </section>
      <section className="tracos">
        <div className="segredo"><h3>Segredo</h3><Escrito rotulo="Segredo" valor={p.segredo} mudar={campo("segredo")} exemplo={EXEMPLOS.segredo} /></div>
        {outros.map(([nome, rotulo]) => <div key={nome}><h3>{rotulo}</h3><Escrito rotulo={rotulo} valor={p[nome]} mudar={campo(nome)} exemplo={EXEMPLOS[nome]} /></div>)}
      </section>
      <Ligados titulo="Onde vive" tipo="lugar" todos={dados.lugares.map((l) => ({ ...l, detalhe: resumir(l.descricao) }))} escolhidos={casas} endereco={(x) => caminho(dados.livro.id, "lugares", x)} vazio={<p className="suave">Nenhum lugar criado ainda.</p>}
        mudar={(ids) => {
          const lugar = ids.find((x) => !casas.includes(x)) ?? casas.find((x) => !ids.includes(x));
          if (!lugar) return;
          const moradores = dados.personagem_lugar.filter((l) => l.lugar_id === lugar).map((l) => l.personagem_id);
          void ligar("personagem_lugar", lugar, ids.includes(lugar) ? [...moradores, p.id] : moradores.filter((m) => m !== p.id)).catch(() => {});
        }} />
      {ligando && <JanelaDeRelacao p={p} relacao={ligando === "nova" ? null : ligando} fechar={() => setLigando(null)} />}
      {papeis && <JanelaDePapeis fechar={() => setPapeis(false)} usar={async (nome) => mudar("personagens", p.id, { papel_id: await criar("papeis", { nome }) })} />}
      {excluir && <Confirmar titulo={`Apagar ${p.nome}?`} texto={`A ficha inteira some, junto com ${quantas(relacoes.length, "ligação", "ligações")} com outros personagens. O texto dos capítulos e do enredo continua como está. Isso não vai para Apagados.`} acao="Apagar personagem" fechar={() => setExcluir(false)} sim={() => apagar("personagens", p.id)} />}
    </div>
  );
}

function JanelaDeRelacao({ p, relacao, fechar }: { p: Personagem; relacao: Relacao | null; fechar: () => void }) {
  const { dados, criar, apagar, executar } = useLivro();
  const souA = !relacao || relacao.a_id === p.id;
  const jaLigados = new Set(dados.relacoes.filter((r) => r.id !== relacao?.id).flatMap((r) => (r.a_id === p.id ? [r.b_id] : r.b_id === p.id ? [r.a_id] : [])));
  const opcoes = dados.personagens.filter((x) => x.id !== p.id && !jaLigados.has(x.id));
  const [outro, setOutro] = useState(relacao ? (souA ? relacao.b_id : relacao.a_id) : (opcoes[0]?.id ?? ""));
  const [outroE, setOutroE] = useState(relacao ? (souA ? relacao.b_e : relacao.a_e) : "");
  const [euSou, setEuSou] = useState(relacao ? (souA ? relacao.a_e : relacao.b_e) : "");
  const [texto, setTexto] = useState(relacao?.texto ?? "");
  const [ocupado, fazer] = useOcupado();
  const nomeDoOutro = dados.personagens.find((x) => x.id === outro)?.nome ?? "";
  const campos = souA ? { a_id: p.id, b_id: outro, a_e: euSou.trim(), b_e: outroE.trim(), texto } : { a_id: outro, b_id: p.id, a_e: outroE.trim(), b_e: euSou.trim(), texto };
  const concluir = async (acao: () => Promise<unknown>) => (await fazer(acao)) && fechar();
  if (!opcoes.length) return <Janela titulo={`Ligar ${p.nome} a alguém`} fechar={fechar}><p>{p.nome} já tem ligação com todos os personagens. Abra uma delas para mudar.</p><button type="button" className="b c inicio" onClick={fechar}>Fechar</button></Janela>;
  return (
    <Janela titulo={relacao ? `${p.nome} e ${nomeDoOutro}` : `Ligar ${p.nome} a alguém`} fechar={fechar}>
      <form className="pilha" onSubmit={(e) => (e.preventDefault(), void concluir(() => (relacao ? executar("PATCH", `/itens/relacoes/${relacao.id}`, campos) : criar("relacoes", campos))))}>
        <label className="campo">Com quem<select value={outro} onChange={(e) => setOutro(e.target.value)}>{opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>
        <div className="duo" style={{ gridTemplateColumns: "1fr 1fr" }}><Campo rotulo={`${nomeDoOutro} é`} valor={outroE} mudar={setOutroE} exemplo="tio, rival, amigo…" /><Campo rotulo={`${p.nome} é`} valor={euSou} mudar={setEuSou} exemplo="sobrinha, rival, amiga…" /></div>
        <Area rotulo="Como se dão" valor={texto} mudar={setTexto} exemplo="Confiam um no outro? O que nunca foi dito?" />
        <p className="suave">A ligação aparece nas duas fichas.</p>
        <div className="fila"><button className="b p" disabled={ocupado || !outro}>Salvar ligação</button><button type="button" className="b q" onClick={fechar}>Cancelar</button>{relacao && <button type="button" className="b q" style={{ marginLeft: "auto" }} disabled={ocupado} onClick={() => void concluir(() => apagar("relacoes", relacao.id))}><Ic n="lixo" />Desfazer</button>}</div>
      </form>
    </Janela>
  );
}

function JanelaDePapeis({ fechar, usar }: { fechar: () => void; usar: (nome: string) => Promise<void> }) {
  const { dados, mudar, apagar } = useLivro();
  const [nome, setNome] = useState("");
  return (
    <Janela titulo="Papéis na história" fechar={fechar}>
      <div className="pilha" style={{ gap: 12 }}>{dados.papeis.map((x) => <div key={x.id} className="campo" style={{ flexDirection: "row", alignItems: "center" }}><input type="text" aria-label="Nome do papel" value={x.nome} onChange={(e) => mudar("papeis", x.id, { nome: e.target.value })} onBlur={() => !x.nome.trim() && mudar("papeis", x.id, { nome: "Sem nome" })} /><button type="button" className="b q i" aria-label={`Apagar papel ${x.nome}`} onClick={() => void apagar("papeis", x.id).catch(() => {})}><Ic n="lixo" /></button></div>)}</div>
      <form className="pilha" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) void usar(nome.trim()).then(fechar, () => {}); }}><Campo rotulo="Novo papel" valor={nome} mudar={setNome} exemplo="Guardião, traidor, alívio cômico…" /><div className="fila"><button className="b p" disabled={!nome.trim()}>Criar e usar nesta ficha</button><button type="button" className="b q" onClick={fechar}>Fechar</button></div></form>
    </Janela>
  );
}
