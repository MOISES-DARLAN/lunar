import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { pedir } from "../lib/api.ts";
import { marcarVisto } from "../lib/primeiraVez.ts";
import { caminho, ir } from "../lib/rota.ts";
import { LuaViva } from "../pecas/LuaViva.tsx";

const CHEIA = [0.16, 0.36, 0.58, 0.8, 1];
const ALTURAS = [88, 68, 84, 62, 44, 52, 30, 0, 26, 44, 14, 56];

const CENAS: { titulo: string; texto: string; mostra: ReactNode }[] = [
  { titulo: "Escreva o livro que você imagina", texto: "A Lunar transforma ideias soltas em personagens, lugares e enredo, e acompanha você até a última página.", mostra: null },
  {
    titulo: "Comece com qualquer ideia",
    texto: "Anote do jeito que vier. Depois ela vira personagem, lugar ou parte do enredo, sem escrever de novo.",
    mostra: (
      <>
        <div className="papel nota">Um tio que cuida do farol e esconde alguma coisa</div>
        <div className="papel ficha-mostra">
          <span className="letra">A</span>
          <div><b className="nome-mostra">Anselmo</b><p>Mentor. Tio de Nara.</p></div>
          <p className="inteira"><b>Segredo</b><br />Escondeu o diário da mãe dela.</p>
        </div>
      </>
    ),
  },
  {
    titulo: "Saiba sempre o que vem depois",
    texto: "A jornada do herói vira um caminho em doze etapas, com perguntas sobre a sua história. Pule, junte ou mude a ordem quando quiser.",
    mostra: (
      <div className="papel enredo-mostra">
        <svg viewBox="0 0 600 150" className="caminho-mostra" aria-hidden="true">
          <polyline points={ALTURAS.map((a, i) => `${25 + i * 50},${a + 30}`).join(" ")} fill="none" stroke="#8FB0B5" strokeWidth="2" />
          {ALTURAS.map((a, i) => <circle key={i} cx={25 + i * 50} cy={a + 30} r="16" fill={i < 4 ? "#F7D154" : "#1C525B"} stroke="#0C2F36" strokeWidth="4" />)}
        </svg>
        <div><b>Por que Nara hesita?</b><p className="resposta">Prometeu ao tio que nunca sairia de Pedramar.</p></div>
      </div>
    ),
  },
  {
    titulo: "Escreva com a história ao lado",
    texto: "O roteiro, os personagens e os lugares da cena ficam junto do texto. Tudo é salvo sozinho, com versões para voltar atrás.",
    mostra: (
      <div className="papel pagina-mostra">
        <div><b className="nome-mostra">A promessa</b><p>Nara contou os degraus de novo. Cento e doze para subir, cento e doze para descer, e nenhum deles levava para fora de Pedramar.</p><p>— Você prometeu — disse Anselmo.</p></div>
        <div><b>Quem está na cena</b><span>Nara</span><span>Anselmo</span><b>Onde acontece</b><span>Farol Velho</span></div>
      </div>
    ),
  },
  { titulo: "Termine com um livro nas mãos", texto: "Capa, sumário e contracapa, em um PDF pronto para alguém ler. Cada palavra é sua, e seus textos ficam só neste computador.", mostra: null },
];

export function Apresentacao() {
  const [cena, setCena] = useState(0);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const ultima = cena === CENAS.length - 1;
  const { titulo: chamada, texto, mostra } = CENAS[cena];

  useEffect(() => marcarVisto("apresentacao"), []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setCena((c) => Math.min(CENAS.length - 1, c + 1));
      if (e.key === "ArrowLeft") setCena((c) => Math.max(0, c - 1));
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const mudarCena = (nova: number) => {
    setCena(nova);
    titulo.current?.focus({ preventScroll: true });
  };
  const abrir = async (endereco: string, corpo: unknown, parte: string) => {
    setOcupado(true);
    setErro("");
    try {
      const { id, etapa } = await pedir<{ id: string; etapa?: string }>("POST", endereco, corpo);
      ir(caminho(id, parte, etapa));
    } catch (motivo) {
      setErro((motivo as Error).message);
      setOcupado(false);
    }
  };
  const comecar = () => abrir("/livros", { titulo: "" }, "comecar");

  return (
    <main className={ultima ? "abertura final" : "abertura"}>
      <div className="noite" aria-hidden="true">
        <LuaViva cheia={CHEIA[cena]} inicio={0} className="lua" />
        <svg className="mar" viewBox="0 0 1200 300" preserveAspectRatio="none"><path d="M0 120C200 20 420 90 640 128C860 166 1010 80 1200 106V300H0Z" fill="#0A272D" /><path d="M0 214C260 150 520 246 800 208C980 184 1090 204 1200 190V300H0Z" fill="#071D22" /></svg>
        <div className="titulo-da-capa"><b>A sua história</b><span>Seu nome</span></div>
      </div>
      <header><span className="marca">Lunar</span>{!ultima && <a href="#/">Pular apresentação</a>}</header>
      <section className="fala">
        <div key={cena} className="entra">
          <h1 ref={titulo} tabIndex={-1}>{chamada}</h1>
          <p>{texto}</p>
        </div>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="fila">
          {ultima ? (
            <>
              <button type="button" className="principal" disabled={ocupado} onClick={() => void comecar()}>Começar meu livro</button>
              <button type="button" className="segundo" disabled={ocupado} onClick={() => void abrir("/livros/exemplo", {}, "enredo")}>Explorar um livro de exemplo</button>
            </>
          ) : (
            <>
              <button type="button" className="principal" onClick={() => mudarCena(cena + 1)}>{cena === 0 ? "Conhecer a Lunar" : "Continuar"}</button>
              {cena === 0 && <button type="button" className="segundo" disabled={ocupado} onClick={() => void comecar()}>Começar meu livro</button>}
            </>
          )}
        </div>
      </section>
      <div key={`mostra-${cena}`} className="vitrine entra" aria-hidden="true">{mostra}</div>
      <nav aria-label="Partes da apresentação">
        {CENAS.map((c, i) => <button key={c.titulo} type="button" aria-label={c.titulo} aria-current={i === cena ? "step" : undefined} onClick={() => mudarCena(i)}><LuaViva cheia={CHEIA[i]} /></button>)}
      </nav>
    </main>
  );
}
