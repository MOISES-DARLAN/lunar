import { useCallback, useEffect, useState } from "react";
import { ProvedorDoLivro, useLivro } from "./lib/livro.tsx";
import { caminho, useRota } from "./lib/rota.ts";
import { Situacao } from "./pecas/pecas.tsx";
import { Capitulos } from "./telas/Capitulos.tsx";
import { Comecar } from "./telas/Comecar.tsx";
import { Copias } from "./telas/Copias.tsx";
import { Enredo } from "./telas/Enredo.tsx";
import { Escrever } from "./telas/Escrever.tsx";
import { IA } from "./telas/IA.tsx";
import { Ideias } from "./telas/Ideias.tsx";
import { Livros } from "./telas/Livros.tsx";
import { Lugares } from "./telas/Lugares.tsx";
import { Personagens } from "./telas/Personagens.tsx";
import { Publicar } from "./telas/Publicar.tsx";

const PARTES = [
  ["ideias", "Ideias"],
  ["personagens", "Personagens"],
  ["lugares", "Lugares"],
  ["enredo", "Enredo"],
  ["capitulos", "Capítulos"],
  ["pdf", "Capa e PDF"],
] as const;

export function App({ recuperados }: { recuperados: number }) {
  const rota = useRota();
  const [erro, setErro] = useState("");
  const [mostra, setMostra] = useState(recuperados > 0);
  const aoFalhar = useCallback((motivo: string) => setErro(motivo), []);

  useEffect(() => setErro(""), [rota.livro]);
  useEffect(() => {
    if (!mostra) return;
    const relogio = setTimeout(() => setMostra(false), 9000);
    return () => clearTimeout(relogio);
  }, [mostra]);

  const faixa = mostra && <div role="status" className="aviso">Recuperei o que não tinha dado tempo de salvar da última vez.</div>;
  if (!rota.livro) return <>{rota.parte === "copias" ? <Copias /> : <Livros />}{faixa}</>;
  if (erro) {
    return (
      <div className="pagina">
        <p className="erro" role="alert">{erro}</p>
        <div className="fila"><button type="button" className="principal" onClick={() => location.reload()}>Tentar de novo</button><a href="#/" className="segundo" onClick={() => setErro("")}>Meus livros</a></div>
      </div>
    );
  }
  return (
    <ProvedorDoLivro key={rota.livro} id={rota.livro} aoFalhar={aoFalhar}>
      <Partes parte={rota.parte} item={rota.item} />
      {faixa}
    </ProvedorDoLivro>
  );
}

function Partes({ parte, item }: { parte: string; item: string | null }) {
  const { dados } = useLivro();
  useEffect(() => {
    document.title = `${dados.livro.titulo} | Lunar`;
    return () => void (document.title = "Lunar");
  }, [dados.livro.titulo]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [parte, item]);
  if (parte === "comecar") return <Comecar />;
  if (parte === "escrever" && item) return <Escrever key={item} id={item} />;
  const atual = parte === "ia" ? "enredo" : parte;
  return (
    <div className="livro">
      <div className="menu">
        <header><div className="marca">Lunar</div><div className="titulo">{dados.livro.titulo}</div></header>
        <nav aria-label="Partes do livro">
          {PARTES.map(([id, nome]) => <a key={id} href={caminho(dados.livro.id, id)} aria-current={id === atual ? "page" : undefined}>{nome}</a>)}
        </nav>
        <footer><Situacao /><a href="#/">Meus livros</a></footer>
      </div>
      {parte === "ideias" ? <Ideias /> : parte === "personagens" ? <Personagens id={item} /> : parte === "lugares" ? <Lugares id={item} /> : parte === "capitulos" ? <Capitulos /> : parte === "pdf" ? <Publicar /> : parte === "ia" ? <IA /> : <Enredo id={item} />}
    </div>
  );
}
