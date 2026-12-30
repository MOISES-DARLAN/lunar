import type { CSSProperties, ReactNode } from "react";
import { CORES, DESENHOS, ehCor, ilustracao } from "../../compartilhado/capas.ts";
import type { Cor, Desenho } from "../../compartilhado/capas.ts";
import type { DaCapa } from "../../compartilhado/tipos.ts";
import { Lua } from "./LuaViva.tsx";

const PONTOS = (() => {
  let x = 7;
  return Array.from({ length: 70 }, (_, i) => {
    x = (x * 73 + 41) % 997;
    return { cx: x * 1.44, cy: (x * 31 + 17 * i) % 613, r: i % 5 ? 1 : 1.9, o: 0.25 + (i % 4) * 0.16 };
  });
})();

export const Estrelas = () => (
  <svg className="estrelas" viewBox="0 0 1436 860" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    {PONTOS.map((p, i) => <circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill="#fff" opacity={p.o} />)}
  </svg>
);

export const Mar = ({ altura = "32%" }: { altura?: string }) => (
  <svg className="mar" style={{ height: altura }} viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 96C150 20 330 64 520 112C760 172 960 60 1200 92V300H0Z" fill="#0F3A42" />
    <path d="M0 168C220 92 480 176 720 160C930 146 1060 138 1200 158V300H0Z" fill="#0A272D" />
    <path d="M0 236C300 190 560 262 820 232C980 214 1090 232 1200 224V300H0Z" fill="#071D22" />
  </svg>
);

export const Brilho = ({ largura = 210 }: { largura?: number }) => (
  <div className="brilho" style={{ left: "50%", width: largura }} aria-hidden="true">{[92, 64, 78, 40, 54, 22].map((w) => <i key={w} style={{ width: `${w}%` }} />)}</div>
);

export const Marca = ({ para = "#/" }: { para?: string }) => <a className="marca" href={para}><Lua cheia={0.3} />Artifex Lunar</a>;

export function Arte({ livro, semTexto }: { livro: DaCapa; semTexto?: boolean }) {
  const tintas = CORES[ehCor(livro.capa_cor) ? livro.capa_cor : "petroleo"];
  const comTitulo = !semTexto && (!livro.capa_id || Boolean(livro.titulo_na_capa));
  return (
    <div className="arte" style={{ "--f": tintas.fundo, "--t": livro.capa_id ? "#fff" : tintas.texto } as CSSProperties} aria-hidden="true">
      <img className="capa-pronta" src={livro.capa_id ? `/api/imagens/${livro.capa_id}` : `data:image/svg+xml,${encodeURIComponent(ilustracao(livro.capa_desenho, livro.capa_cor))}`} alt="" />
      {comTitulo && <div className={livro.capa_id ? "faixa-titulo" : undefined}><b>{livro.titulo}</b><span>{livro.autor}</span></div>}
    </div>
  );
}

export function Tomo({ livro, style }: { livro: DaCapa; style?: CSSProperties }) {
  return <div className="tomo" style={{ "--m2": CORES[ehCor(livro.capa_cor) ? livro.capa_cor : "petroleo"].chao, ...style } as CSSProperties}><Arte livro={livro} /></div>;
}

export const capaDe = (capa_desenho: Desenho, capa_cor: Cor, titulo: string, autor: string): DaCapa => ({ titulo, autor, capa_desenho, capa_cor, capa_id: null, titulo_na_capa: 1 });

export function EscolhaDeCapa({ desenho, cor, mudar }: { desenho: string; cor: string; mudar: (c: { capa_desenho?: Desenho; capa_cor?: Cor }) => void }) {
  return (
    <>
      <div className="pilha" style={{ gap: 12 }}>
        <h3>Desenho</h3>
        <div className="amostras">{(Object.keys(DESENHOS) as Desenho[]).map((d) => <button key={d} type="button" className="desenho" aria-pressed={d === desenho} aria-label={`Desenho ${DESENHOS[d].nome}`} onClick={() => mudar({ capa_desenho: d })}><Arte semTexto livro={capaDe(d, ehCor(cor) ? cor : "petroleo", "", "")} /></button>)}</div>
      </div>
      <div className="pilha" style={{ gap: 12 }}>
        <h3>Cor</h3>
        <div className="amostras">{(Object.keys(CORES) as Cor[]).map((c) => <button key={c} type="button" className="amostra" style={{ "--c": CORES[c].fundo } as CSSProperties} aria-pressed={c === cor} aria-label={`Cor ${CORES[c].nome}`} onClick={() => mudar({ capa_cor: c })} />)}</div>
      </div>
    </>
  );
}

const TONS = [["#F7D154", "#14282B"], ["#DDD5F2", "#3A2D63"], ["#BFDAD9", "#123F47"], ["#F3B9C8", "#5B2A55"], ["#1C525B", "#FFFFFF"]];

const tomDe = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TONS.length;
let elenco = new Map<string, number>();

export function vestirElenco(ids: string[]) {
  const usos = TONS.map(() => 0);
  elenco = new Map(ids.map((id) => {
    const menos = Math.min(...usos);
    let tom = tomDe(id);
    while (usos[tom] > menos) tom = (tom + 1) % TONS.length;
    usos[tom] += 1;
    return [id, tom];
  }));
}

export function Rosto({ pessoa, grande }: { pessoa: { id: string; nome: string; imagem_id: string | null }; grande?: boolean }) {
  const [fundo, letra] = TONS[elenco.get(pessoa.id) ?? tomDe(pessoa.id)];
  return <span className={grande ? "rosto gr" : "rosto"} style={{ "--c": fundo, "--k": letra } as CSSProperties} aria-hidden="true">{pessoa.nome.trim().charAt(0).toUpperCase() || "?"}{pessoa.imagem_id && <img src={`/api/imagens/${pessoa.imagem_id}`} alt="" />}</span>;
}

export type Parada = { id: string; nome: string; altura: number; cheia: number; fase: string; pulada?: boolean };

export function Trilha({ paradas, atual, abrir }: { paradas: Parada[]; atual: string | undefined; abrir: (id: string) => void }) {
  const pontos = paradas.map((p, i) => [50 + i * 100, Math.min(92, Math.max(4, p.altura)) + 23]);
  const linha = pontos.map(([x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const meio = (pontos[i - 1][0] + x) / 2;
    return `C${meio} ${pontos[i - 1][1]} ${meio} ${y} ${x} ${y}`;
  }).join("");
  const largura = { minWidth: paradas.length * 80 };
  return (
    <div className="trilha larga">
      <svg className="linha" style={largura} viewBox={`0 0 ${paradas.length * 100} 190`} preserveAspectRatio="none" aria-hidden="true"><path d={linha} fill="none" stroke="#5C8C94" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg>
      <ol style={{ ...largura, gridTemplateColumns: `repeat(${paradas.length}, minmax(0, 1fr))` }}>
        {paradas.map((p) => (
          <li key={p.id} style={{ paddingTop: Math.min(92, Math.max(4, p.altura)) }}>
            <button type="button" aria-pressed={p.id === atual} className={p.pulada ? "pulada" : undefined} onClick={() => abrir(p.id)}><Lua cheia={p.cheia} nome={p.fase} /><span>{p.nome}</span></button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Porta({ cheia, livro, giro, children }: { cheia: ReactNode; livro: DaCapa; giro?: string; children: ReactNode }) {
  return (
    <div className="porta">
      <div className="ceu escuro chega"><Estrelas />{cheia}<Mar /><Brilho /><Marca para="#/inicio" /><div className="palco" aria-hidden="true"><Tomo livro={livro} style={giro ? { transform: giro } : undefined} /></div></div>
      <main className="painel">{children}</main>
    </div>
  );
}
