import { useState } from "react";
import type { Lugar } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Area, Confirmar, Etiquetas, Foto, Nome, PedirNome, quantas } from "../pecas/pecas.tsx";

export function Lugares({ id }: { id: string | null }) {
  const { dados, criar } = useLivro();
  const [criando, setCriando] = useState<{ pai: string } | null>(null);
  const atual = dados.lugares.find((l) => l.id === id) ?? dados.lugares[0];
  const Caixa = ({ lugar, nivel }: { lugar: Lugar; nivel: number }) => {
    const dentro = dados.lugares.filter((l) => l.pai_id === lugar.id);
    return (
      <div className={`lugar-caixa n${nivel < 3 ? nivel : 3 + ((nivel - 3) % 2)}`}>
        <a href={caminho(dados.livro.id, "lugares", lugar.id)} aria-current={lugar === atual ? "true" : undefined}>{lugar.nome || "Sem nome"}</a>
        {dentro.length > 0 && <div>{dentro.map((l) => <Caixa key={l.id} lugar={l} nivel={nivel + 1} />)}</div>}
      </div>
    );
  };
  return (
    <main className="pagina">
      <div className="fila pontas"><h1>Lugares</h1><button type="button" className="principal" onClick={() => setCriando({ pai: "" })}>Novo lugar</button></div>
      {atual ? (
        <div className="colunas">
          <div className="mundo">{dados.lugares.filter((l) => !l.pai_id).map((l) => <Caixa key={l.id} lugar={l} nivel={0} />)}</div>
          <Detalhe key={atual.id} lugar={atual} criarDentro={() => setCriando({ pai: atual.id })} />
        </div>
      ) : <div className="vazio"><h2>Onde a história acontece?</h2><p>Crie o mundo e depois coloque reinos, cidades e casas dentro dele.</p></div>}
      {criando && (
        <PedirNome titulo="Novo lugar" rotulo="Nome" exemplo="Pode ser provisório" acao="Criar lugar" fechar={() => setCriando(null)} criar={async (nome) => ir(caminho(dados.livro.id, "lugares", await criar("lugares", { nome, pai_id: criando.pai || null })))}>
          {dados.lugares.length > 0 && <label className="campo"><span>Fica dentro de</span><select value={criando.pai} onChange={(e) => setCriando({ pai: e.target.value })}><option value="">Nenhum outro lugar</option>{dados.lugares.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></label>}
        </PedirNome>
      )}
    </main>
  );
}

function Detalhe({ lugar, criarDentro }: { lugar: Lugar; criarDentro: () => void }) {
  const { dados, mudar, apagar, ligar, executar, avisar } = useLivro();
  const [excluir, setExcluir] = useState(false);
  const descendentes = new Set([lugar.id]);
  for (let antes = 0; antes !== descendentes.size; ) {
    antes = descendentes.size;
    for (const l of dados.lugares) if (l.pai_id && descendentes.has(l.pai_id)) descendentes.add(l.id);
  }
  const filhos = dados.lugares.filter((l) => l.pai_id === lugar.id).length;
  return (
    <div className="pilha">
      <Foto larga livroId={dados.livro.id} imagemId={lugar.imagem_id} texto="Escolher imagem" descricao={lugar.nome} mudar={(imagem_id) => mudar("lugares", lugar.id, { imagem_id })} avisar={avisar} />
      <Nome rotulo="Nome do lugar" valor={lugar.nome} mudar={(nome) => mudar("lugares", lugar.id, { nome })} vazio="Sem nome" />
      <label className="campo"><span>Fica dentro de</span>
        <select value={lugar.pai_id ?? ""} onChange={(e) => void executar("PATCH", `/itens/lugares/${lugar.id}`, { pai_id: e.target.value || null }).catch(() => {})}>
          <option value="">Nenhum outro lugar</option>{dados.lugares.filter((l) => !descendentes.has(l.id)).map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
        </select>
      </label>
      <Area rotulo="Descrição" valor={lugar.descricao} mudar={(descricao) => mudar("lugares", lugar.id, { descricao })} exemplo="O que se vê, se ouve e se sente ao chegar?" />
      <Etiquetas titulo="Quem vive aqui" tipo="pessoa" todos={dados.personagens} escolhidos={dados.personagem_lugar.filter((x) => x.lugar_id === lugar.id).map((x) => x.personagem_id)} endereco={(x) => caminho(dados.livro.id, "personagens", x)} mudar={(ids) => void ligar("personagem_lugar", lugar.id, ids).catch(() => {})} />
      <div className="fila"><button type="button" className="segundo" onClick={criarDentro}>Criar um lugar dentro deste</button><button type="button" className="simples" onClick={() => setExcluir(true)}>Apagar lugar</button></div>
      {excluir && <Confirmar titulo={`Apagar ${lugar.nome}?`} texto={filhos ? `${filhos === 1 ? "O lugar que está dentro dele sobe" : `Os ${quantas(filhos, "lugar", "lugares")} que estão dentro dele sobem`} um nível e não ${filhos === 1 ? "some" : "somem"}.` : "A descrição e a imagem somem junto."} acao="Apagar lugar" fechar={() => setExcluir(false)} sim={() => apagar("lugares", lugar.id)} />}
    </div>
  );
}
