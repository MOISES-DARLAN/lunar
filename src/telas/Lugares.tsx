import { Suspense, lazy, useState } from "react";
import type { ReactNode } from "react";
import type { Lugar } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Ic } from "../pecas/icones.tsx";
import { Confirmar, EscolherImagem, Escrito, Ligados, Mais, Nome, PedirNome, quantas } from "../pecas/pecas.tsx";

const Mapa = lazy(() => import("./Mapa.tsx").then((m) => ({ default: m.Mapa })));
const MODO = "lunar:lugares";

export function Lugares({ id }: { id: string | null }) {
  const [modo, setModo] = useState(() => localStorage.getItem(MODO) ?? "mapa");
  const trocar = (m: string) => (localStorage.setItem(MODO, m), setModo(m));
  const troca = <div role="group" aria-label="Ver lugares" className="troca modos">{[["mapa", "Mapa"], ["lista", "Lista"]].map(([m, nome]) => <button key={m} type="button" aria-pressed={m === modo} className={m === modo ? "parte ativa" : "parte"} onClick={() => trocar(m)}>{nome}</button>)}</div>;
  return modo === "mapa" ? <main className="tela-mapa"><Suspense fallback={null}><Mapa id={id} /></Suspense>{troca}</main> : <Lista id={id?.startsWith("em:") ? id.slice(3) : id} troca={troca} />;
}

function Lista({ id, troca }: { id: string | null; troca: ReactNode }) {
  const { dados, criar } = useLivro();
  const [criando, setCriando] = useState<{ pai: string } | null>(null);
  const atual = dados.lugares.find((l) => l.id === id) ?? dados.lugares[0];
  const caixa = (lugar: Lugar, nivel: number) => {
    const dentro = dados.lugares.filter((l) => l.pai_id === lugar.id);
    return <div key={lugar.id} className={`regiao n${nivel < 3 ? nivel : 3 + ((nivel - 3) % 2)}`}><a href={caminho(dados.livro.id, "lugares", lugar.id)} aria-current={lugar === atual ? "page" : undefined}>{lugar.nome || "Sem nome"}</a>{dentro.length > 0 && <div>{dentro.map((l) => caixa(l, nivel + 1))}</div>}</div>;
  };
  return (
    <main className="pagina">
      <div className="fila pontas"><h1>Lugares</h1>{troca}{atual && <button type="button" className="b p" onClick={() => setCriando({ pai: "" })}><Ic n="mais" />Novo lugar</button>}</div>
      {atual ? <div className="corpo" style={{ padding: 0, gridTemplateColumns: undefined }}><div className="mapa">{dados.lugares.filter((l) => !l.pai_id).map((l) => caixa(l, 0))}</div><Detalhe key={atual.id} lugar={atual} criarDentro={() => setCriando({ pai: atual.id })} /></div>
        : <div className="vazio"><h2>Onde a história acontece?</h2><p>Crie o mundo e depois coloque reinos, cidades e casas dentro dele.</p><button type="button" className="b p" onClick={() => setCriando({ pai: "" })}><Ic n="mais" />Criar lugar</button></div>}
      {criando && <PedirNome titulo="Novo lugar" rotulo="Nome" exemplo="Pode ser provisório" acao="Criar lugar" fechar={() => setCriando(null)} criar={async (nome) => ir(caminho(dados.livro.id, "lugares", await criar("lugares", { nome, pai_id: criando.pai || null })))}>{dados.lugares.length > 0 && <label className="campo">Fica dentro de<select value={criando.pai} onChange={(e) => setCriando({ pai: e.target.value })}><option value="">Nenhum outro lugar</option>{dados.lugares.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></label>}</PedirNome>}
    </main>
  );
}

export function Detalhe({ lugar, criarDentro, children }: { lugar: Lugar; criarDentro: () => void; children?: ReactNode }) {
  const { dados, mudar, apagar, ligar, mudarJa, avisar } = useLivro();
  const [excluir, setExcluir] = useState(false);
  const descendentes = new Set([lugar.id]);
  for (let antes = 0; antes !== descendentes.size; ) {
    antes = descendentes.size;
    for (const l of dados.lugares) if (l.pai_id && descendentes.has(l.pai_id)) descendentes.add(l.id);
  }
  const filhos = dados.lugares.filter((l) => l.pai_id === lugar.id).length;
  return (
    <div className="pilha" style={{ gap: 26 }}>
      <EscolherImagem livroId={dados.livro.id} descricao={lugar.nome} avisar={avisar} mudar={(imagem_id) => mudar("lugares", lugar.id, { imagem_id })}>{(ocupado) => <><span className="vista"><Ic n={ocupado ? "relogio" : "imagem"} />{lugar.imagem_id && <img src={`/api/imagens/${lugar.imagem_id}`} alt="" />}</span></>}</EscolherImagem>
      <div style={{ display: "flex", gap: 12, alignItems: "start" }}><Nome rotulo="Nome do lugar" valor={lugar.nome} mudar={(nome) => mudar("lugares", lugar.id, { nome })} vazio="Sem nome" /><Mais rotulo="Opções do lugar" classe="b c i" opcoes={[{ icone: "mais", nome: "Criar dentro deste", fazer: criarDentro }, lugar.imagem_id && { icone: "imagem", nome: "Tirar imagem", fazer: () => mudar("lugares", lugar.id, { imagem_id: null }) }, { icone: "lixo", nome: "Apagar lugar", fazer: () => setExcluir(true) }]} /></div>
      <Escrito rotulo="Descrição" valor={lugar.descricao} mudar={(descricao) => mudar("lugares", lugar.id, { descricao })} exemplo="O que se vê, se ouve e se sente ao chegar?" />
      {children}
      <label className="campo">Fica dentro de<select className="leve" value={lugar.pai_id ?? ""} onChange={(e) => void mudarJa("lugares", lugar.id, { pai_id: e.target.value || null }).catch(() => {})}><option value="">Nenhum outro lugar</option>{dados.lugares.filter((l) => !descendentes.has(l.id)).map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></label>
      <Ligados titulo="Quem vive aqui" tipo="pessoa" todos={dados.personagens.map((p) => ({ ...p, detalhe: dados.papeis.find((x) => x.id === p.papel_id)?.nome }))} escolhidos={dados.personagem_lugar.filter((x) => x.lugar_id === lugar.id).map((x) => x.personagem_id)} endereco={(x) => caminho(dados.livro.id, "personagens", x)} mudar={(ids) => void ligar("personagem_lugar", lugar.id, ids).catch(() => {})} vazio={<p className="suave">Nenhum personagem criado ainda.</p>} />
      {excluir && <Confirmar titulo={`Apagar ${lugar.nome}?`} texto={`${filhos ? `${filhos === 1 ? "O lugar que está dentro dele sobe um nível e não some." : `Os ${quantas(filhos, "lugar", "lugares")} que estão dentro dele sobem um nível e não somem.`}` : "A descrição e a imagem somem junto."}${dados.mapas.some((m) => m.lugar_id === lugar.id) ? " O mapa de dentro também some, com as versões dele." : ""} Isso não vai para Apagados.`} acao="Apagar lugar" fechar={() => setExcluir(false)} sim={() => apagar("lugares", lugar.id)} />}
    </div>
  );
}
