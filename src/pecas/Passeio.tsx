import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LuaViva } from "./LuaViva.tsx";

const PASSOS = [
  { alvo: "luas", titulo: "Sua história, do início ao fim", texto: "Cada lua é uma etapa da jornada do herói. Ela enche conforme você planeja e escreve. Clique em qualquer uma para abrir." },
  { alvo: "pergunta", titulo: "Responda o que já souber", texto: "Cada resposta vira o roteiro do capítulo. O que ficar em branco pode esperar." },
  { alvo: "fichas", titulo: "Ideias, pessoas e lugares", texto: "Guarde aqui tudo o que imaginar. As fichas aparecem sozinhas nas perguntas e ao lado do texto." },
  { alvo: "capitulo", titulo: "Daqui você começa a escrever", texto: "O capítulo abre com o roteiro, os personagens e os lugares da cena bem ao lado." },
  { alvo: "situacao", titulo: "Tudo é salvo sozinho", texto: "Este aviso mostra a hora do último salvamento. Na escrita, dá para voltar a versões anteriores do capítulo." },
  { alvo: "pdf", titulo: "E no fim, um livro", texto: "Monte a capa e exporte o PDF quando quiser, mesmo com um capítulo só." },
];

type Area = { x: number; y: number; l: number; a: number };

function medir(alvo: string): Area | null {
  const caixas = [...document.querySelectorAll(`[data-guia="${alvo}"]`)].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
  if (!caixas.length) return null;
  const x = Math.max(4, Math.min(...caixas.map((r) => r.left)) - 8);
  const y = Math.max(4, Math.min(...caixas.map((r) => r.top)) - 8);
  return { x, y, l: Math.min(innerWidth - 4, Math.max(...caixas.map((r) => r.right)) + 8) - x, a: Math.min(innerHeight - 4, Math.max(...caixas.map((r) => r.bottom)) + 8) - y };
}

function lugarDoCartao(area: Area | null, altura: number) {
  const largura = Math.min(380, innerWidth - 32);
  const dentro = (v: number, max: number) => Math.max(16, Math.min(v, max));
  const maxX = innerWidth - largura - 16;
  const maxY = innerHeight - altura - 16;
  if (!area) return { width: largura, left: maxX / 2, top: maxY / 2 };
  if (area.y + area.a + altura + 32 < innerHeight) return { width: largura, left: dentro(area.x, maxX), top: area.y + area.a + 16 };
  if (area.x + area.l + largura + 32 < innerWidth) return { width: largura, left: area.x + area.l + 16, top: dentro(area.y, maxY) };
  if (area.y - altura - 16 > 16) return { width: largura, left: dentro(area.x, maxX), top: area.y - altura - 16 };
  return { width: largura, left: dentro(area.x - largura - 16, maxX), top: dentro(area.y, maxY) };
}

export function Passeio({ fechar }: { fechar: () => void }) {
  const [passo, setPasso] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const [altura, setAltura] = useState(230);
  const janela = useRef<HTMLDialogElement>(null);
  const cartao = useRef<HTMLDivElement>(null);
  const { alvo, titulo, texto } = PASSOS[passo];
  const ultimo = passo === PASSOS.length - 1;

  useEffect(() => {
    const d = janela.current!;
    if (!d.open) d.showModal();
    return () => {
      d.close();
      window.scrollTo(0, 0);
    };
  }, []);
  useLayoutEffect(() => {
    document.querySelector(`[data-guia="${alvo}"]`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
    const atualizar = () => {
      setArea(medir(alvo));
      setAltura(cartao.current?.offsetHeight ?? 230);
    };
    atualizar();
    window.addEventListener("resize", atualizar);
    window.addEventListener("scroll", atualizar, true);
    return () => {
      window.removeEventListener("resize", atualizar);
      window.removeEventListener("scroll", atualizar, true);
    };
  }, [alvo]);

  return (
    <dialog ref={janela} className="passeio" aria-labelledby="passeio-titulo" onCancel={(e) => (e.preventDefault(), fechar())}>
      <div className="foco" style={area ? { left: area.x, top: area.y, width: area.l, height: area.a } : { left: "50%", top: "50%", width: 0, height: 0 }} />
      <div ref={cartao} className="cartao" style={lugarDoCartao(area, altura)}>
        <div className="fila" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
          <LuaViva cheia={(passo + 1) / PASSOS.length} inicio={0} />
          <div aria-live="polite"><h2 id="passeio-titulo">{titulo}</h2><p>{texto}</p></div>
        </div>
        <div className="fila">
          <button type="button" className="b p" autoFocus onClick={() => (ultimo ? fechar() : setPasso(passo + 1))}>{ultimo ? "Começar a criar" : "Próximo"}</button>
          {passo > 0 && <button type="button" className="b q" onClick={() => setPasso(passo - 1)}>Voltar</button>}
          {!ultimo && <button type="button" className="b q" style={{ marginLeft: "auto" }} onClick={fechar}>Pular passeio</button>}
        </div>
      </div>
    </dialog>
  );
}
