import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { VENCEU } from "./lib/api.ts";
import { ProvedorDoLivro, useLivro } from "./lib/livro.tsx";
import { jaViu, marcarVisto } from "./lib/primeiraVez.ts";
import { caminho, ir, useRota } from "./lib/rota.ts";
import { useSessao } from "./lib/sessao.ts";
import { Arte } from "./pecas/cena.tsx";
import type { NomeDeIcone } from "./pecas/icones.tsx";
import { Ic } from "./pecas/icones.tsx";
import { Passeio } from "./pecas/Passeio.tsx";
import { Situacao, palavras } from "./pecas/pecas.tsx";
import { Criar, Entrar, Esqueci, NovaSenha, SessaoVenceu } from "./telas/Acesso.tsx";
import { Apagados } from "./telas/Apagados.tsx";
import { Capitulos } from "./telas/Capitulos.tsx";
import { Comecar } from "./telas/Comecar.tsx";
import { TelaDaConta } from "./telas/Conta.tsx";
import { Copias } from "./telas/Copias.tsx";
import { Enredo } from "./telas/Enredo.tsx";
import { IA } from "./telas/IA.tsx";
import { Ideias } from "./telas/Ideias.tsx";
import { Inicio } from "./telas/Inicio.tsx";
import { Livros } from "./telas/Livros.tsx";
import { Lugares } from "./telas/Lugares.tsx";
import { Personagens } from "./telas/Personagens.tsx";
import { Privacidade } from "./telas/Privacidade.tsx";
import { Publicar } from "./telas/Publicar.tsx";

const trazerEscrita = () => import("./telas/Escrever.tsx");
const Escrever = lazy(() => trazerEscrita().then((m) => ({ default: m.Escrever })));
const PARTES: [string, string, NomeDeIcone][] = [["ideias", "Ideias", "ideia"], ["personagens", "Personagens", "pessoas"], ["lugares", "Lugares", "lugar"], ["enredo", "Enredo", "trama"], ["capitulos", "Capítulos", "folhas"], ["pdf", "Capa e PDF", "livro"]];

export function App({ recuperados }: { recuperados: number }) {
  const rota = useRota();
  const { modo, conta } = useSessao();
  const [venceu, setVenceu] = useState(false);
  const [mostra, setMostra] = useState(recuperados > 0);

  useEffect(() => {
    const aviso = () => setVenceu(true);
    window.addEventListener(VENCEU, aviso);
    return () => window.removeEventListener(VENCEU, aviso);
  }, []);
  useEffect(() => {
    if (!mostra) return;
    const relogio = setTimeout(() => setMostra(false), 8000);
    return () => clearTimeout(relogio);
  }, [mostra]);
  const pagina = `${rota.livro}/${rota.parte}/${rota.parte === "escrever" ? rota.item : ""}`;
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pagina]);

  return (
    <>
      <Tela key={conta?.id ?? "fora"} />
      {venceu && modo === "online" && conta && <SessaoVenceu conta={conta} fechar={() => setVenceu(false)} />}
      {mostra && <div role="status" className="aviso">Recuperei o que não tinha dado tempo de salvar da última vez.</div>}
    </>
  );
}

function Tela() {
  const rota = useRota();
  const { modo, conta } = useSessao();
  if (rota.parte === "privacidade") return <Privacidade />;
  if (modo === "online" && !conta) {
    if (rota.parte === "entrar" || rota.livro || ["apagados", "conta"].includes(rota.parte)) return <Entrar />;
    if (rota.parte === "criar") return <Criar />;
    if (rota.parte === "esqueci") return <Esqueci />;
    if (rota.parte === "nova-senha") return <NovaSenha token={rota.item ?? ""} />;
    return <Inicio />;
  }
  if (rota.livro) return <Livro key={rota.livro} id={rota.livro} />;
  if (rota.parte === "nova-senha" && modo === "online") return <NovaSenha token={rota.item ?? ""} />;
  if (rota.parte === "inicio") return <Inicio />;
  if (rota.parte === "apagados") return <Apagados />;
  if (rota.parte === "conta" && modo === "online") return <TelaDaConta />;
  if (rota.parte === "copias" && modo === "local") return <Copias />;
  return <Livros />;
}

function Livro({ id }: { id: string }) {
  const [erro, setErro] = useState("");
  const aoFalhar = useCallback((motivo: string) => setErro(motivo), []);
  if (erro) return <main className="pagina"><p className="alerta" role="alert">{erro}</p><div className="fila"><button type="button" className="b p" onClick={() => setErro("")}>Tentar de novo</button><a href="#/" className="b c">Meus livros</a></div></main>;
  return <ProvedorDoLivro id={id} aoFalhar={aoFalhar}><Partes /></ProvedorDoLivro>;
}

function Partes() {
  const { parte, item } = useRota();
  const { dados } = useLivro();
  const [passeio, setPasseio] = useState(() => !jaViu("passeio"));
  const [fixo, setFixo] = useState(() => localStorage.getItem("lunar:menu") === "aberto");
  const [gaveta, setGaveta] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(() => setGaveta(false), [parte, item]);
  useEffect(() => {
    if (!gaveta) return;
    const sair = (e: KeyboardEvent) => { if (e.key === "Escape") { setGaveta(false); menu.current?.focus(); } };
    window.addEventListener("keydown", sair);
    return () => window.removeEventListener("keydown", sair);
  }, [gaveta]);
  const alternar = () => {
    if (matchMedia("(max-width: 1000px)").matches) return setGaveta(!gaveta);
    localStorage.setItem("lunar:menu", fixo ? "fechado" : "aberto");
    setFixo(!fixo);
  };
  useEffect(() => void trazerEscrita(), []);
  useEffect(() => {
    document.title = `${dados.livro.titulo} | Artifex Lunar`;
    return () => void (document.title = "Artifex Lunar");
  }, [dados.livro.titulo]);
  if (parte === "comecar") return <Comecar />;
  if (parte === "escrever" && item) return <Suspense fallback={<div className="mesa" />}><Escrever key={item} id={item} /></Suspense>;
  if (parte === "pdf") return <Publicar />;
  const atual = parte === "ia" ? "enredo" : parte;
  return (
    <div className={`obra${fixo ? " fixo" : ""}${gaveta ? " gaveta" : ""}`}>
      <header className="cabeca"><button ref={menu} type="button" className="b q i" aria-label="Abrir o menu" aria-expanded={gaveta} onClick={alternar}><Ic n="menu" /></button><b>{PARTES.find(([p]) => p === atual)?.[1]}</b><Situacao /></header>
      <div className="veu" onClick={() => setGaveta(false)} />
      <aside className="lado">
        <button type="button" className="aba sanduiche" aria-label={fixo || gaveta ? "Recolher o menu" : "Manter o menu aberto"} aria-expanded={fixo || gaveta} onClick={alternar}><Ic n="menu" /></button>
        <a className="aba" href="#/"><Ic n="volta" />Meus livros</a>
        <div className="livro"><Arte semTexto livro={dados.livro} /><div><b>{dados.livro.titulo}</b><small>{palavras(dados.capitulos.reduce((n, c) => n + c.palavras, 0))}</small></div></div>
        <nav aria-label="Partes do livro">
          {PARTES.map(([p, nome, icone]) => <a key={p} className="aba" href={caminho(dados.livro.id, p)} data-guia={p === "pdf" ? "pdf" : ["ideias", "personagens", "lugares"].includes(p) ? "fichas" : undefined} aria-current={p === atual ? "page" : undefined}><Ic n={icone} />{nome}</a>)}
          <button type="button" className="aba" onClick={() => (ir(caminho(dados.livro.id, "enredo")), setPasseio(true))}><Ic n="ajuda" />Como usar</button>
        </nav>
        <footer data-guia="situacao"><Situacao /></footer>
      </aside>
      {parte === "ideias" ? <Ideias /> : parte === "personagens" ? <Personagens id={item} /> : parte === "lugares" ? <Lugares id={item} /> : parte === "capitulos" ? <Capitulos /> : parte === "ia" ? <IA /> : <Enredo id={item} />}
      {passeio && parte === "enredo" && dados.etapas.length > 0 && <Passeio fechar={() => (marcarVisto("passeio"), setPasseio(false))} />}
    </div>
  );
}
