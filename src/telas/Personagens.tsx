import { useState } from "react";
import { CAMPOS_DO_PERSONAGEM } from "../../compartilhado/tipos.ts";
import type { Personagem, Relacao } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Area, Campo, Confirmar, Etiquetas, Foto, Janela, Nome, PedirNome, quantas } from "../pecas/pecas.tsx";

export function Personagens({ id }: { id: string | null }) {
  const { dados, criar } = useLivro();
  const papelPedido = id?.startsWith("novo-") ? id.slice(5) : null;
  const [criando, setCriando] = useState(Boolean(papelPedido));
  const [papel, setPapel] = useState(papelPedido ?? "");
  const atual = dados.personagens.find((p) => p.id === id) ?? dados.personagens[0];
  const nomeDoPapel = (p: Personagem) => dados.papeis.find((x) => x.id === p.papel_id)?.nome ?? "Sem papel";
  return (
    <main className="personagens">
      <aside>
        <h2>Personagens</h2>
        {dados.personagens.map((p) => <a key={p.id} href={caminho(dados.livro.id, "personagens", p.id)} aria-current={p === atual ? "true" : undefined}><b>{p.nome || "Sem nome"}</b>{nomeDoPapel(p)}</a>)}
        <button type="button" className="principal" onClick={() => (setPapel(""), setCriando(true))}>Novo personagem</button>
      </aside>
      {atual ? <Ficha key={atual.id} p={atual} /> : <div className="pagina"><div className="vazio"><h2>Quem vive nesta história?</h2><p>Comece por quem você já imagina, mesmo que seja só um nome.</p></div></div>}
      {criando && (
        <PedirNome titulo="Novo personagem" rotulo="Nome" exemplo="Pode ser provisório" acao="Criar personagem" fechar={() => setCriando(false)} criar={async (nome) => ir(caminho(dados.livro.id, "personagens", await criar("personagens", { nome, papel_id: papel || null })))}>
          <label className="campo"><span>Papel na história</span><select value={papel} onChange={(e) => setPapel(e.target.value)}><option value="">Decidir depois</option>{dados.papeis.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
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
  const lugares = dados.personagem_lugar.filter((l) => l.personagem_id === p.id).map((l) => l.lugar_id);
  const [quem, ...outros] = CAMPOS_DO_PERSONAGEM;

  return (
    <div className="pagina">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 32 }}>
        <Foto livroId={dados.livro.id} imagemId={p.imagem_id} texto="Escolher imagem" descricao={p.nome} mudar={(imagem_id) => mudar("personagens", p.id, { imagem_id })} avisar={avisar} />
        <div className="pilha cresce" style={{ gap: 16 }}>
          <Nome rotulo="Nome do personagem" valor={p.nome} mudar={campo("nome")} vazio="Sem nome" />
          <label className="fila"><b>Papel na história</b>
            <select style={{ width: "auto" }} value={p.papel_id ?? ""} onChange={(e) => (e.target.value === "editar" ? setPapeis(true) : mudar("personagens", p.id, { papel_id: e.target.value || null }))}>
              <option value="">Sem papel</option>{dados.papeis.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}<option value="editar">Criar ou mudar papéis…</option>
            </select>
          </label>
          <Area rotulo={quem[1]} valor={p[quem[0]]} mudar={campo(quem[0])} exemplo="Antes de tudo começar, quem é essa pessoa?" />
        </div>
      </div>
      <section className="pilha junto">
        <div className="fila pontas"><h2>Família e relações</h2><button type="button" className="segundo" disabled={dados.personagens.length < 2} onClick={() => setLigando("nova")}>Ligar a alguém</button></div>
        {dados.personagens.length < 2 && <p className="suave">Crie outro personagem para poder ligar os dois.</p>}
        {relacoes.length > 0 && (
          <ul className="linhas">
            {relacoes.map((r) => {
              const outro = dados.personagens.find((x) => x.id === (r.a_id === p.id ? r.b_id : r.a_id));
              if (!outro) return null;
              return (
                <li key={r.id}>
                  <span className="letra">{outro.imagem_id ? <img src={`/api/imagens/${outro.imagem_id}`} alt="" /> : outro.nome.trim().charAt(0).toUpperCase() || "?"}</span>
                  <span style={{ flex: "0 1 170px" }}><a href={caminho(dados.livro.id, "personagens", outro.id)} style={{ fontWeight: 800, fontSize: 20 }}>{outro.nome}</a><br />{(r.a_id === p.id ? r.b_e : r.a_e) || <span className="suave">Sem parentesco</span>}</span>
                  <span className="cresce escrito">{r.texto}</span>
                  <button type="button" className="simples" onClick={() => setLigando(r)}>Editar</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className="duas">{outros.map(([nome, rotulo]) => <Area key={nome} rotulo={rotulo} valor={p[nome]} mudar={campo(nome)} />)}</section>
      <Etiquetas titulo="Onde vive" tipo="lugar" todos={dados.lugares} escolhidos={lugares} endereco={(x) => caminho(dados.livro.id, "lugares", x)}
        mudar={(ids) => {
          const lugar = ids.find((x) => !lugares.includes(x)) ?? lugares.find((x) => !ids.includes(x));
          if (!lugar) return;
          const moradores = dados.personagem_lugar.filter((l) => l.lugar_id === lugar).map((l) => l.personagem_id);
          void ligar("personagem_lugar", lugar, ids.includes(lugar) ? [...moradores, p.id] : moradores.filter((m) => m !== p.id)).catch(() => {});
        }} />
      <button type="button" className="simples inicio" onClick={() => setExcluir(true)}>Apagar personagem</button>
      {ligando && <JanelaDeRelacao p={p} relacao={ligando === "nova" ? null : ligando} fechar={() => setLigando(null)} />}
      {papeis && <JanelaDePapeis fechar={() => setPapeis(false)} usar={async (nome) => mudar("personagens", p.id, { papel_id: await criar("papeis", { nome }) })} />}
      {excluir && <Confirmar titulo={`Apagar ${p.nome}?`} texto={`A ficha inteira some, junto com ${quantas(relacoes.length, "ligação", "ligações")} com outros personagens. O texto dos capítulos e do enredo continua como está.`} acao="Apagar personagem" fechar={() => setExcluir(false)} sim={() => apagar("personagens", p.id)} />}
    </div>
  );
}

function JanelaDeRelacao({ p, relacao, fechar }: { p: Personagem; relacao: Relacao | null; fechar: () => void }) {
  const { dados, criar, apagar, executar } = useLivro();
  const souA = !relacao || relacao.a_id === p.id;
  const jaLigados = new Set(dados.relacoes.filter((r) => r !== relacao).flatMap((r) => (r.a_id === p.id ? [r.b_id] : r.b_id === p.id ? [r.a_id] : [])));
  const opcoes = dados.personagens.filter((x) => x.id !== p.id && !jaLigados.has(x.id));
  const [outro, setOutro] = useState(relacao ? (souA ? relacao.b_id : relacao.a_id) : (opcoes[0]?.id ?? ""));
  const [outroE, setOutroE] = useState(relacao ? (souA ? relacao.b_e : relacao.a_e) : "");
  const [euSou, setEuSou] = useState(relacao ? (souA ? relacao.a_e : relacao.b_e) : "");
  const [texto, setTexto] = useState(relacao?.texto ?? "");
  const [ocupado, setOcupado] = useState(false);
  const nomeDoOutro = dados.personagens.find((x) => x.id === outro)?.nome ?? "";
  const fazer = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    try { await acao(); fechar(); } catch { setOcupado(false); }
  };
  const campos = souA ? { a_id: p.id, b_id: outro, a_e: euSou.trim(), b_e: outroE.trim(), texto } : { a_id: outro, b_id: p.id, a_e: outroE.trim(), b_e: euSou.trim(), texto };
  if (!opcoes.length) return <Janela titulo={`Ligar ${p.nome} a alguém`} fechar={fechar}><p>{p.nome} já tem ligação com todos os personagens. Use Editar na lista para mudar uma delas.</p><button type="button" className="segundo inicio" onClick={fechar}>Fechar</button></Janela>;
  return (
    <Janela titulo={relacao ? `${p.nome} e ${nomeDoOutro}` : `Ligar ${p.nome} a alguém`} fechar={fechar}>
      <form className="pilha" onSubmit={(e) => (e.preventDefault(), void fazer(() => (relacao ? executar("PATCH", `/itens/relacoes/${relacao.id}`, campos) : criar("relacoes", campos))))}>
        <label className="campo"><span>Com quem</span><select value={outro} onChange={(e) => setOutro(e.target.value)}>{opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>
        <div className="duas" style={{ gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Campo rotulo={`${nomeDoOutro} é`} valor={outroE} mudar={setOutroE} exemplo="tio, rival, melhor amigo…" />
          <Campo rotulo={`${p.nome} é`} valor={euSou} mudar={setEuSou} exemplo="sobrinha, rival, melhor amiga…" />
        </div>
        <Area rotulo="Como se dão" valor={texto} mudar={setTexto} exemplo="Confiam um no outro? O que nunca foi dito?" />
        <p className="texto2">A ligação aparece nas duas fichas.</p>
        <div className="fila"><button className="principal" disabled={ocupado || !outro}>Salvar ligação</button><button type="button" className="segundo" onClick={fechar}>Cancelar</button>{relacao && <button type="button" className="simples" onClick={() => void fazer(() => apagar("relacoes", relacao.id))}>Desfazer ligação</button>}</div>
      </form>
    </Janela>
  );
}

function JanelaDePapeis({ fechar, usar }: { fechar: () => void; usar: (nome: string) => Promise<void> }) {
  const { dados, mudar, apagar } = useLivro();
  const [nome, setNome] = useState("");
  return (
    <Janela titulo="Papéis na história" fechar={fechar}>
      <ul className="linhas">
        {dados.papeis.map((x) => <li key={x.id}><input type="text" className="cresce" aria-label="Nome do papel" value={x.nome} onChange={(e) => mudar("papeis", x.id, { nome: e.target.value })} onBlur={() => !x.nome.trim() && mudar("papeis", x.id, { nome: "Sem nome" })} /><button type="button" className="simples" onClick={() => void apagar("papeis", x.id).catch(() => {})}>Apagar</button></li>)}
      </ul>
      <form className="pilha" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) void usar(nome.trim()).then(fechar, () => {}); }}>
        <Campo rotulo="Novo papel" valor={nome} mudar={setNome} exemplo="Guardião, traidor, alívio cômico…" />
        <div className="fila"><button className="principal" disabled={!nome.trim()}>Criar e usar nesta ficha</button><button type="button" className="segundo" onClick={fechar}>Fechar</button></div>
      </form>
    </Janela>
  );
}
