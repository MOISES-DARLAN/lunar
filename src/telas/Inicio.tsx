import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { comecarLivro } from "../lib/comecarLivro.ts";
import { capaEscolhida, escolherCapa, marcarVisto } from "../lib/primeiraVez.ts";
import type { CapaEscolhida } from "../lib/primeiraVez.ts";
import { ir } from "../lib/rota.ts";
import { useSessao } from "../lib/sessao.ts";
import { EscolhaDeCapa, Estrelas, Mar, Marca, Rosto, Tomo, Trilha, capaDe } from "../pecas/cena.tsx";
import { Assinatura } from "../pecas/Assinatura.tsx";
import { Ic } from "../pecas/icones.tsx";
import { Lua, LuaViva } from "../pecas/LuaViva.tsx";

const FILEIRA = [capaDe("casa", "petroleo", "A casa de vidro", "Caio Nunes"), capaDe("bosque", "nevoa", "Raiz funda", "Inês Couto"), capaDe("mar", "lilas", "O último mar", "Lia Prado"), capaDe("serra", "amora", "Serra Alta", "Davi Rocha"), capaDe("farol", "lilas", "O farol", "Rute Sá")];
const ETAPAS: [string, number, number, string, string][] = [
  ["Mundo comum", 88, 1, "Como é um dia normal de Lia?", "Ajuda a avó a contar os potes toda manhã. Nenhum pode ficar aberto."],
  ["Chamado", 66, 1, "O que acontece que muda tudo?", "Um pote amanhece vazio, justo o que tinha o nome dela."],
  ["Recusa", 84, 0.5, "Por que Lia hesita?", "Prometeu nunca perguntar de onde veio a água."],
  ["Mentor", 60, 0.5, "O que a avó revela?", "O mar não secou. Foi guardado."],
  ["Travessia", 42, 0.25, "Que limite Lia atravessa?", "O portão de sal, no fim do deserto."],
  ["Aliados", 54, 0.25, "Em quem dá para confiar?", "Em Téo, que conhece todas as marés de cor e nunca viu uma."],
  ["Aproximação", 30, 0, "Qual é o lugar mais perigoso?", ""],
  ["Provação", 4, 0, "O que Lia quase perde?", ""],
  ["Recompensa", 28, 0, "O que Lia conquista?", ""],
  ["Volta", 46, 0, "O que persegue Lia na volta?", ""],
  ["Ressurreição", 16, 0, "Qual é a última prova?", ""],
  ["Retorno", 58, 0, "O que ficou diferente?", ""],
];
const PARADAS = ETAPAS.map(([nome, altura, cheia], i) => ({ id: String(i), nome, altura, cheia, fase: "" }));

function Moldura({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.8);
  useLayoutEffect(() => {
    const observar = new ResizeObserver(([e]) => setEscala(e.contentRect.width < 700 ? 1 : e.contentRect.width / 1360));
    observar.observe(ref.current!);
    return () => observar.disconnect();
  }, []);
  return <div className="moldura" ref={ref} inert aria-hidden="true"><div style={{ transform: `scale(${escala})` }}>{children}</div></div>;
}

const Pessoa = ({ id, nome, detalhe }: { id: string; nome: string; detalhe: string }) => <div className="quem"><Rosto pessoa={{ id, nome, imagem_id: null }} /><span><b>{nome}</b><small>{detalhe}</small></span></div>;

const Escrita = () => (
  <div className="mesa">
    <div><div className="regua"><span className="b q"><Ic n="volta" />Capítulos</span><div className="meio"><span className="b q" style={{ font: "750 17px var(--serif)" }}>N</span><span className="b q" style={{ font: "italic 600 19px Georgia, serif" }}>I</span><span className="b q">Separar cena</span></div><span className="estado"><Ic n="certo" />Salvo às 14h32</span></div>
      <article className="papel-folha"><h1>Sal na janela</h1><p>A avó de Lia guardava o mar em potes. Cada um tinha uma data e um nome, e ninguém podia abrir.</p><p>— Nem o meu? — perguntou Lia.</p><p>— Principalmente o seu.</p><div className="cena-sep"><i /><i /><i /></div><p>Naquela noite o vento mudou de lado. Lia acordou com gosto de sal na boca e contou os potes no escuro, passando o dedo de tampa em tampa, como a avó ensinou. Faltava um.</p><p>Contou de novo, mais devagar. Continuava faltando.</p></article></div>
    <div className="apoio"><div className="etapa"><Lua cheia={0.5} /><h2>Recusa</h2></div><div className="nota"><h3>Por que Lia hesita?</h3><p>Prometeu nunca perguntar de onde veio a água.</p></div><div className="nota"><h3>O que faz Lia mudar de ideia?</h3><p>O pote que falta é o que tem o nome dela.</p></div><div><h3>Quem está na cena</h3><Pessoa id="a" nome="Lia" detalhe="Quer ver o mar de verdade" /><Pessoa id="b" nome="Avó" detalhe="Esconde o último pote" /></div><div><h3>Onde acontece</h3><div className="quem"><span className="miniatura"><Ic n="lugar" /></span><span><b>Casa dos potes</b><small>Fria, escura, cheira a sal</small></span></div></div></div>
  </div>
);

export function Inicio() {
  const { modo, conta } = useSessao();
  const [etapa, setEtapa] = useState(2);
  const [capa, setCapa] = useState(capaEscolhida);
  const [erro, setErro] = useState("");
  const dentro = Boolean(conta);
  useEffect(() => marcarVisto("apresentacao"), []);
  const mudarCapa = (c: Partial<CapaEscolhida>) => {
    const nova = { ...capa, ...c };
    setCapa(nova);
    escolherCapa(nova);
  };
  const comecar = () => (dentro ? comecarLivro().catch((e: Error) => setErro(e.message)) : ir("#/criar"));
  const rolar = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return (
    <main>
      <div className="ceu capa-site escuro chega">
        <Estrelas /><LuaViva cheia={1} inicio={0.3} className="astro" /><Mar altura="30%" />
        <header className="barra-site"><Marca para="#/inicio" /><button type="button" className="b q some" onClick={() => rolar("como")}>Como funciona</button><button type="button" className="b q some" onClick={() => rolar("capas")}>Capas</button>{dentro ? <a className="b c" href="#/">Meus livros</a> : <a className="b c" href="#/entrar">Entrar</a>}</header>
        <div className="chamada"><h1>Existe um livro que só você pode escrever</h1><p>A Artifex Lunar organiza suas ideias, mostra o próximo passo da história e entrega o livro pronto para alguém ler.</p><button type="button" className="b p g" onClick={() => void comecar()}>Começar meu livro<Ic n="seta" /></button>{erro && <p className="alerta" role="alert">{erro}</p>}</div>
        <div className="fileira" aria-hidden="true">{FILEIRA.map((l) => <Tomo key={l.titulo} livro={l} />)}</div>
      </div>
      <section className="faixa" id="como"><div className="miolo"><h2>Escreva com a história inteira ao lado</h2><p className="lead">Quem está na cena, onde ela acontece e o que precisa acontecer. Tudo à vista, enquanto você escreve.</p><Moldura><Escrita /></Moldura></div></section>
      <section className="ceu escuro faixa"><div className="miolo"><div className="dois"><h2>Nunca mais trave na página em branco</h2><p style={{ fontSize: 18.7, color: "#D5E3E4" }}>Doze etapas guiam a história do início ao fim. Escolha uma lua e veja a pergunta que ela faz.</p></div><Trilha paradas={PARADAS} atual={String(etapa)} abrir={(id) => setEtapa(Number(id))} /><div className="resposta" aria-live="polite"><b>{ETAPAS[etapa][3]}</b><p>{ETAPAS[etapa][4] || "Cada etapa traz perguntas sobre a sua história. Você responde quando souber, e a resposta vira o roteiro do capítulo."}</p></div></div></section>
      <section className="faixa" id="capas" style={{ background: "var(--lilas2)" }}><div className="miolo atelie claro" style={{ "--anel": "#F1EDFA" } as React.CSSProperties}><Tomo livro={capaDe(capa.capa_desenho, capa.capa_cor, capa.titulo.trim() || "Sua história", conta?.nome || "Seu nome")} /><div className="pilha" style={{ gap: 28 }}><div><h2>Já dá para ver na estante</h2><p className="lead">Dê um título e escolha a capa. Tudo pode mudar depois.</p></div><label className="campo" style={{ maxWidth: 460 }}>Título da sua história<input type="text" maxLength={80} placeholder="Sua história" value={capa.titulo} onChange={(e) => mudarCapa({ titulo: e.target.value })} /></label><EscolhaDeCapa desenho={capa.capa_desenho} cor={capa.capa_cor} mudar={mudarCapa} /><button type="button" className="b p g inicio" onClick={() => void comecar()}>Começar com esta capa<Ic n="seta" /></button></div></div></section>
      <section className="faixa"><div className="miolo promessas"><div><h3>Cada palavra é sua</h3><p>A Lunar pergunta e organiza. Ela nunca escreve a história no seu lugar.</p></div><div><h3>Seu texto fica salvo</h3><p>Ele é guardado enquanto você digita, e cada capítulo tem versões anteriores para voltar atrás.</p></div><div><h3>Termina em livro</h3><p>Capa, sumário, capítulos e contracapa em um PDF pronto para enviar ou imprimir.</p></div></div></section>
      <section className="ceu escuro fecho"><Estrelas /><Lua cheia={1} className="astro" /><Mar altura="120px" /><h2>A primeira linha pode ser hoje</h2><button type="button" className="b p g" onClick={() => void comecar()}>Começar meu livro<Ic n="seta" /></button></section>
      <footer className="rodape"><Marca para="#/inicio" /><Assinatura solta /><a className="b q" style={{ color: "#D5E3E4" }} href="#/privacidade">{modo === "online" ? "Privacidade" : "Seus textos e a privacidade"}</a></footer>
    </main>
  );
}
