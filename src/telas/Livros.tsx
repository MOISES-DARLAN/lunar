import { useCallback, useEffect, useState } from "react";
import type { LivroNaLista } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { esvaziar } from "../lib/fila.ts";
import { caminho, ir } from "../lib/rota.ts";
import { Campo, Confirmar, Janela, Lua, palavras, quantas } from "../pecas/pecas.tsx";

export function Livros() {
  const [livros, setLivros] = useState<LivroNaLista[] | null>(null);
  const [erro, setErro] = useState("");
  const [criando, setCriando] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [apagar, setApagar] = useState<LivroNaLista | null>(null);
  const [renomear, setRenomear] = useState<LivroNaLista | null>(null);

  const ler = useCallback(async () => {
    try {
      await esvaziar();
      setLivros(await pedir<LivroNaLista[]>("GET", "/livros"));
      setErro("");
    } catch (motivo) {
      setErro((motivo as Error).message);
    }
  }, []);
  useEffect(() => void ler(), [ler]);

  const tentar = async (acao: () => Promise<unknown>) => {
    try {
      await acao();
    } catch (motivo) {
      setErro((motivo as Error).message);
      setRenomear(null);
      setApagar(null);
      setCriando(false);
    }
  };
  const criar = () => tentar(async () => ir(caminho((await pedir<{ id: string }>("POST", "/livros", { titulo })).id, "comecar")));

  return (
    <div className="entrada">
      <aside>
        <div className="marca" style={{ font: "800 34px/1 var(--livro)" }}>Lunar</div>
        <Lua fase={3} tamanho={300} muda />
        <p style={{ color: "#D5E3E4" }}>Você escreve a história. A Lunar organiza as ideias e mostra o caminho.</p>
      </aside>
      <main className="alto">
        <div className="pilha">
          <div className="fila pontas"><h1>Meus livros</h1><button type="button" className="principal" onClick={() => (setTitulo(""), setCriando(true))}>Novo livro</button></div>
          {erro && <div className="erro" role="alert">{erro} <button type="button" className="simples" onClick={() => void ler()}>Tentar de novo</button></div>}
          {livros?.length === 0 && (
            <div className="vazio"><h2>Nenhum livro ainda</h2><p>Basta a vontade de escrever. A Lunar faz quatro perguntas para dar o primeiro passo.</p><button type="button" className="principal" onClick={() => setCriando(true)}>Começar meu livro</button></div>
          )}
          {livros && livros.length > 0 && (
            <ul className="linhas">
              {livros.map((l) => (
                <li key={l.id}>
                  <div className="capinha">{l.capa_id && <img src={`/api/imagens/${l.capa_id}`} alt="" />}</div>
                  <div className="cresce">
                    <a href={caminho(l.id, "enredo")} style={{ font: "700 25px/1.2 var(--livro)", textDecoration: "none", overflowWrap: "anywhere" }}>{l.titulo}</a>
                    <div className="suave">{l.capitulos ? `${quantas(l.capitulos, "capítulo", "capítulos")}, ${palavras(l.palavras).toLowerCase()}` : "Sem capítulos ainda"}</div>
                  </div>
                  <button type="button" className="simples" onClick={() => (setTitulo(l.titulo), setRenomear(l))}>Renomear</button>
                  <button type="button" className="simples" onClick={() => setApagar(l)}>Apagar</button>
                </li>
              ))}
            </ul>
          )}
          <a href="#/copias" className="inicio">Cópias de segurança</a>
        </div>
      </main>
      {criando && (
        <Janela titulo="Novo livro" fechar={() => setCriando(false)}>
          <form className="pilha" onSubmit={(e) => (e.preventDefault(), void criar())}>
            <Campo rotulo="Título" valor={titulo} mudar={setTitulo} exemplo="Pode deixar em branco e decidir depois" limite={300} />
            <div className="fila"><button className="principal">Criar livro</button><button type="button" className="segundo" onClick={() => setCriando(false)}>Cancelar</button></div>
          </form>
        </Janela>
      )}
      {renomear && (
        <Janela titulo="Renomear livro" fechar={() => setRenomear(null)}>
          <form className="pilha" onSubmit={(e) => { e.preventDefault(); void tentar(async () => { await pedir("PATCH", `/livros/${renomear.id}`, { titulo: titulo.trim() }); setRenomear(null); await ler(); }); }}>
            <Campo rotulo="Título" valor={titulo} mudar={setTitulo} limite={300} />
            <div className="fila"><button className="principal" disabled={!titulo.trim()}>Salvar título</button><button type="button" className="segundo" onClick={() => setRenomear(null)}>Cancelar</button></div>
          </form>
        </Janela>
      )}
      {apagar && (
        <Confirmar
          titulo={`Apagar "${apagar.titulo}"?`}
          texto={`Vão junto ${quantas(apagar.capitulos, "capítulo", "capítulos")}, os personagens, os lugares e o enredo. Uma cópia fica guardada em Cópias de segurança.`}
          acao="Apagar livro"
          sim={() => tentar(async () => { await pedir("DELETE", `/livros/${apagar.id}`); await ler(); })}
          fechar={() => setApagar(null)}
        />
      )}
    </div>
  );
}
