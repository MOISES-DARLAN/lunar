import { useState } from "react";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { Campo } from "../pecas/pecas.tsx";
import { LuaViva } from "../pecas/LuaViva.tsx";

const CHEIA = [0.1, 0.32, 0.54, 0.78, 1];
const VAZIO = "Em branco por enquanto";

export function Comecar() {
  const { dados, executar, mudarLivro } = useLivro();
  const semTitulo = dados.livro.titulo === "Livro sem título";
  const [nomeDoLivro, setNomeDoLivro] = useState(semTitulo ? "" : dados.livro.titulo);
  const [passo, setPasso] = useState(0);
  const [nome, setNome] = useState("");
  const [respostas, setRespostas] = useState(["", "", "", ""]);
  const [ocupado, setOcupado] = useState(false);
  const heroi = nome.trim() || "essa pessoa";
  const perguntas = [
    ["Como é o mundo da sua história?", "Pode ser um reino inventado ou um lugar igual ao nosso com uma única coisa diferente. Escreva do jeito que vier.", "Uma vila à beira-mar onde a névoa apaga a memória das pessoas…"],
    ["Quem vai viver essa aventura?", "Conte quem é antes de tudo começar: onde vive, o que faz, com quem mora.", "Cuida do farol com o tio desde criança e nunca saiu da vila…"],
    [`O que ${heroi} mais quer?`, "Um desejo simples já serve. É ele que faz a história andar.", "Descobrir por que a mãe foi embora…"],
    ["O que está no caminho?", "Pode ser alguém, um lugar, uma lei, um medo. Quanto mais difícil, melhor a história.", "A luz do farol se apagou, e só dá para acendê-la do outro lado da serra…"],
  ];
  const [titulo, ajuda, exemplo] = perguntas[Math.min(passo, 3)];
  const mudar = (valor: string) => setRespostas((r) => r.map((x, i) => (i === passo ? valor : x)));
  const terminar = async () => {
    setOcupado(true);
    try {
      if (nomeDoLivro.trim()) mudarLivro({ titulo: nomeDoLivro.trim() });
      if (nome.trim() || respostas.some((r) => r.trim())) {
        await executar("POST", `/livros/${dados.livro.id}/comecar`, { mundo: respostas[0], nome, quem: respostas[1], quer: respostas[2], obstaculo: respostas[3] });
      }
      ir(caminho(dados.livro.id, "enredo"));
    } catch {
      setOcupado(false);
    }
  };
  if (dados.personagens.length || dados.lugares.length) {
    return <div className="pagina"><h1>Este livro já começou</h1><a className="principal inicio" href={caminho(dados.livro.id, "enredo")}>Ver o enredo</a></div>;
  }
  return (
    <div className="entrada">
      <aside>
        <a href="#/" style={{ color: "#fff", font: "800 34px/1 var(--livro)", textDecoration: "none" }}>Lunar</a>
        <LuaViva cheia={CHEIA[passo]} inicio={0} />
        <p style={{ color: "#D5E3E4" }}>A lua enche conforme sua história ganha forma. Nenhuma resposta é definitiva: tudo pode mudar depois.</p>
      </aside>
      <main>
        {passo < 4 ? (
          <form key={passo} className="pilha" onSubmit={(e) => (e.preventDefault(), setPasso(passo + 1))}>
            <div className="suave">Pergunta {passo + 1} de 4</div>
            <h1 className="grande">{titulo}</h1>
            <p className="texto2" style={{ fontSize: 20 }}>{ajuda}</p>
            {passo === 1 && <Campo rotulo="Nome" valor={nome} mudar={setNome} exemplo="Pode ser provisório" limite={300} />}
            <textarea aria-label="Sua resposta" value={respostas[passo]} onChange={(e) => mudar(e.target.value)} placeholder={exemplo} style={{ minHeight: 160, fontSize: 20 }} autoFocus={passo !== 1} />
            <div className="fila">
              <button className="principal">Continuar</button>
              {!respostas[passo].trim() && <button type="button" className="segundo" onClick={() => setPasso(passo + 1)}>Ainda não sei</button>}
              {passo > 0 && <button type="button" className="simples" onClick={() => setPasso(passo - 1)}>Voltar</button>}
              {passo === 0 && <a href={caminho(dados.livro.id, "enredo")}>Pular as perguntas</a>}
            </div>
          </form>
        ) : (
          <div className="pilha">
            <h1 className="grande">Sua história já tem por onde começar</h1>
            <p className="texto2">Cada resposta vai para o lugar dela. O que ficou em branco aparece no enredo quando for a hora.</p>
            <ul className="linhas">
              {[["Lugares", respostas[0]], ["Personagens", [nome, respostas[1]].map((t) => t.trim()).filter(Boolean).join("\n")], ["O que quer", respostas[2]], ["O obstáculo", respostas[3]]].map(([onde, texto]) => (
                <li key={onde} style={{ alignItems: "flex-start" }}><b style={{ flex: "0 0 130px" }}>{onde}</b><span className={texto.trim() ? "cresce escrito" : "cresce suave"}>{texto.trim() || VAZIO}</span></li>
              ))}
            </ul>
            <Campo rotulo="Título do livro" valor={nomeDoLivro} mudar={setNomeDoLivro} exemplo="Pode decidir depois" limite={300} />
            <div className="fila"><button type="button" className="principal" onClick={terminar} disabled={ocupado}>Guardar e ver o enredo</button><button type="button" className="simples" onClick={() => setPasso(3)}>Rever respostas</button></div>
          </div>
        )}
      </main>
    </div>
  );
}
