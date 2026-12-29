import { useEffect, useState } from "react";
import { guardarRascunho, lerRascunho } from "../lib/primeiraVez.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { useSessao } from "../lib/sessao.ts";
import { Porta } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { Lua, LuaViva } from "../pecas/LuaViva.tsx";
import { Campo, useOcupado } from "../pecas/pecas.tsx";

const ASTRO = { width: "min(44vw, 72vh)", left: "50%", top: "45%", translate: "-50% -50%" };
const SEM_TITULO = "Livro sem título";

export function Comecar() {
  const { dados, executar, mudarLivro } = useLivro();
  const conta = useSessao().conta;
  const [antes] = useState(() => lerRascunho(dados.livro.id));
  const [passo, setPasso] = useState(Math.min(4, Math.max(0, Number(antes?.passo) || 0)));
  const [nome, setNome] = useState(antes?.nome ?? "");
  const [respostas, setRespostas] = useState(antes?.respostas ?? ["", "", "", ""]);
  const [titulo, setTitulo] = useState(antes?.titulo || (dados.livro.titulo === SEM_TITULO ? "" : dados.livro.titulo));
  const [autor, setAutor] = useState(antes?.autor || dados.livro.autor || conta?.nome || "");
  const [ocupado, fazer] = useOcupado();
  const perguntas = [
    ["Como é o mundo da sua história?", "Pode ser um reino inventado ou uma cidade igual à sua, com uma única coisa diferente.", "Um deserto onde o mar é guardado em potes…"],
    ["Quem vai viver essa aventura?", "Conte quem é antes de tudo começar: onde vive, o que faz, com quem mora.", "Ajuda a avó a contar os potes toda manhã…"],
    [`O que ${nome.trim() || "essa pessoa"} mais quer?`, "Um desejo simples já serve. É ele que faz a história andar.", "Ver o mar de verdade, uma vez que seja…"],
    ["O que está no caminho?", "Pode ser alguém, um lugar, uma lei, um medo. Quanto mais difícil, melhor a história.", "A avó, que jurou nunca abrir pote nenhum…"],
  ];
  const jaComecou = dados.personagens.length > 0 || dados.lugares.length > 0;
  useEffect(() => {
    guardarRascunho(dados.livro.id, jaComecou ? null : { passo, nome, respostas, titulo, autor });
  }, [dados.livro.id, jaComecou, passo, nome, respostas, titulo, autor]);
  const terminar = () => fazer(async () => {
    mudarLivro({ titulo: titulo.trim() || SEM_TITULO, autor: autor.trim() });
    if (nome.trim() || respostas.some((r) => r.trim())) await executar("POST", `/livros/${dados.livro.id}/comecar`, { mundo: respostas[0], nome, quem: respostas[1], quer: respostas[2], obstaculo: respostas[3] });
    guardarRascunho(dados.livro.id, null);
    ir(caminho(dados.livro.id, "enredo"));
  });
  const capa = { ...dados.livro, titulo: titulo.trim() || "Sua história", autor };
  return (
    <Porta cheia={<LuaViva cheia={jaComecou ? 1 : [0.12, 0.36, 0.6, 0.82, 1][passo]} inicio={0} className="astro" style={ASTRO} />} giro={passo === 4 ? "rotateY(-6deg) scale(1.05)" : undefined} livro={capa}>
      {jaComecou ? (
        <div className="form"><h1>Este livro já começou</h1><a className="b p g inicio" href={caminho(dados.livro.id, "enredo")}>Ver o enredo<Ic n="seta" /></a></div>
      ) : passo < 4 ? (
        <form key={passo} noValidate className="form larga" onSubmit={(e) => (e.preventDefault(), setPasso(passo + 1))}>
          <div className="fila pontas"><div className="passos4" role="img" aria-label={`Pergunta ${passo + 1} de 4`}>{perguntas.map((_, i) => <Lua key={i} cheia={i < passo ? 1 : i === passo ? 0.5 : 0} />)}</div>{passo > 0 && <button type="button" className="b q" onClick={() => setPasso(passo - 1)}><Ic n="volta" />Voltar</button>}</div>
          <div><h1>{perguntas[passo][0]}</h1><p className="sub">{perguntas[passo][1]}</p></div>
          {passo === 1 && <Campo rotulo="Nome" valor={nome} mudar={setNome} exemplo="Pode ser provisório" limite={300} />}
          <label className="campo"><textarea aria-label="Sua resposta" value={respostas[passo]} onChange={(e) => setRespostas(respostas.map((r, i) => (i === passo ? e.target.value : r)))} placeholder={perguntas[passo][2]} autoFocus={passo !== 1} /></label>
          <div className="fila"><button className="b p g">Continuar<Ic n="seta" /></button>{!respostas[passo].trim() && <button type="button" className="b q" onClick={() => setPasso(passo + 1)}>Ainda não sei</button>}</div>
        </form>
      ) : (
        <form noValidate className="form larga" onSubmit={(e) => (e.preventDefault(), void terminar())}>
          <div><h1>Sua história já existe</h1><p className="sub">Só falta o que vai na capa. Dá para mudar tudo depois.</p></div>
          <Campo rotulo="Título" valor={titulo} mudar={setTitulo} exemplo="Pode decidir depois" limite={300} />
          <Campo rotulo="Quem escreve" valor={autor} mudar={setAutor} exemplo="Nome que vai na capa" limite={200} />
          <div className="fila"><button className="b p g" disabled={ocupado}>Ver o enredo<Ic n="seta" /></button><button type="button" className="b q" onClick={() => setPasso(3)}>Rever respostas</button></div>
        </form>
      )}
    </Porta>
  );
}
