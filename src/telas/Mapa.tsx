import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as Toque } from "react";
import type { VersaoDoMapa } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { baixar } from "../lib/exportar.ts";
import { atualizarBase, esvaziar, pendenteDe, salvar as enfileirar } from "../lib/fila.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho, ir } from "../lib/rota.ts";
import { TIPOS, construir, tipoDe } from "../mapa/construcoes.ts";
import { Miniatura } from "../mapa/Miniatura.tsx";
import { Mundo3D } from "../mapa/mundo3d.ts";
import { MODELOS, abrirTerreno, acharChao, alturaEm, gerar, guardarTerreno, pincelar } from "../../compartilhado/terreno.ts";
import type { Modelo, Pincel, Terreno } from "../../compartilhado/terreno.ts";
import { Ic } from "../pecas/icones.tsx";
import type { NomeDeIcone } from "../pecas/icones.tsx";
import { Janela, Mais, PedirNome, resumir } from "../pecas/pecas.tsx";
import { Detalhe } from "./Lugares.tsx";

type Ferramenta = "olhar" | Pincel;
const FERRAMENTAS: [Ferramenta, string, NomeDeIcone][] = [["olhar", "Olhar", "mao"], ["erguer", "Erguer", "cima"], ["afundar", "Afundar", "baixo"], ["montanha", "Montanha", "montanha"], ["alisar", "Alisar", "onda"], ["floresta", "Floresta", "arvore"], ["rio", "Rio", "gota"], ["estrada", "Estrada", "estrada"], ["limpar", "Limpar", "borracha"]];
const TAMANHOS: [number, string][] = [[0.55, "Pincel pequeno"], [1.15, "Pincel médio"], [2.2, "Pincel grande"]];
const FINOS: Ferramenta[] = ["rio", "estrada"];
const numero = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const limita = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Lido = { terreno: Terreno | null; revisao: number };
type Sorte = { modelo: Modelo; semente: number };
const acaso = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000_000;

export function Mapa({ id }: { id: string | null }) {
  const { dados } = useLivro();
  const endereco = `/livros/${dados.livro.id}/mapas/mundo`;
  const [lido, setLido] = useState<Lido | null>(null);
  const [erro, setErro] = useState("");
  const ler = () => {
    setErro("");
    pedir<{ dados: string; revisao: number }>("GET", endereco).then((m) => {
      const pendente = pendenteDe(endereco)?.corpo.dados;
      setLido({ terreno: abrirTerreno(typeof pendente === "string" ? pendente : m.dados), revisao: m.revisao });
    }, (motivo: Error) => setErro(motivo.message));
  };
  useEffect(ler, [endereco]);
  if (erro) return <div className="vazio" style={{ margin: "84px 24px" }}><h2>O mapa não abriu</h2><p>{erro}</p><button type="button" className="b p" onClick={ler}>Tentar de novo</button></div>;
  return lido && <Atlas id={id} endereco={endereco} inicial={lido} />;
}

function Atlas({ id, endereco, inicial }: { id: string | null; endereco: string; inicial: Lido }) {
  const { dados, mudar, criar, avisar } = useLivro();
  const { livro, lugares } = dados;
  const revisao = useRef(inicial.revisao);
  const tela = useRef<HTMLCanvasElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const mundo = useRef<Mundo3D | null>(null);
  const [guardado, setGuardado] = useState(inicial.terreno);
  const [criando, setCriando] = useState(!guardado);
  const [sortes, setSortes] = useState<Sorte[]>(() => [{ modelo: "ilha", semente: acaso() }]);
  const { modelo, semente } = sortes[sortes.length - 1];
  const [ferramenta, setFerramenta] = useState<Ferramenta>("olhar");
  const [tamanho, setTamanho] = useState(TAMANHOS[1][0]);
  const [noite, setNoite] = useState(false);
  const [andando, setAndando] = useState(false);
  const [perto, setPerto] = useState<string | null>(null);
  const [colocar, setColocar] = useState<string | null>(null);
  const [ponto, setPonto] = useState<[number, number] | null>(null);
  const [versoes, setVersoes] = useState(false);
  const [voltas, setVoltas] = useState<Terreno[]>([]);
  const [falhou, setFalhou] = useState(false);
  const pinos = useRef(new Map<string, HTMLElement>());
  const arrastando = useRef<string | null>(null);

  const larguras = useRef(new Map<string, number>());

  const noMapa = useMemo(() => lugares.filter((l) => l.mapa_x !== null && l.mapa_y !== null).map((l) => ({ l, x: l.mapa_x!, z: l.mapa_y!, tipo: tipoDe(l, lugares.some((o) => o.pai_id === l.id)), semente: numero(l.id) })), [lugares]);
  const fora = lugares.filter((l) => l.mapa_x === null || l.mapa_y === null);
  const aberto = andando || criando ? undefined : lugares.find((l) => l.id === id);
  const vivos = useRef({ noMapa, andando, perto, aberto: id });
  vivos.current = { noMapa, andando, perto, aberto: id };
  const vestir = () => mundo.current?.vestir(construir(mundo.current.terreno, criando ? [] : vivos.current.noMapa));

  useLayoutEffect(() => {
    let m: Mundo3D;
    try {
      m = new Mundo3D(tela.current!, guardado ?? gerar(modelo, semente));
    } catch {
      setFalhou(true);
      return;
    }
    mundo.current = m;
    if (criando) m.camera.z = 3.6;
    else Object.assign(m.camera, { dist: 19, inclina: 0.42 });
    vestir();
    m.aoQuadro = () => {
      const postas: [number, number, number][] = [], { andando: aPe, noMapa: todos, aberto: escolhido } = vivos.current;
      const fila = todos.map((g) => ({ g, p: m.projetar(g.x, g.z, g.tipo === "nome" ? 0.35 : g.tipo === "farol" || g.tipo === "castelo" ? 1.25 : 0.62), peso: (g.l.id === escolhido ? 100 : 0) + (g.tipo === "nome" ? 6 : 0) })).sort((a, b) => b.peso - a.peso || a.p.dist - b.p.dist);
      for (const { g, p } of fila) {
        const e = pinos.current.get(g.l.id);
        if (!e) continue;
        let some = !p.visivel || (aPe && p.dist > 7), sobe = 0;
        if (!some) {
          const chave = g.l.nome, largura = larguras.current.get(chave) ?? e.offsetWidth;
          if (largura) larguras.current.set(chave, largura);
          const bate = () => postas.some(([x, y, l]) => Math.abs(x - p.x) < (l + largura) / 2 + 4 && Math.abs(y - (p.y - sobe)) < 36);
          while (sobe < 120 && bate()) sobe += 12;
          if (bate()) some = true;
          else postas.push([p.x, p.y - sobe, largura]);
        }
        e.style.visibility = some ? "hidden" : "visible";
        e.style.setProperty("--haste", `${16 + sobe}px`);
        e.style.transform = `translate(-50%,-100%) translate(${p.x.toFixed(1)}px,${(p.y - sobe).toFixed(1)}px)`;
      }
    };
    m.aoAndar = (x, z) => {
      const quem = vivos.current.noMapa.map((g) => ({ id: g.l.id, d: Math.hypot(g.x - x, g.z - z) })).sort((a, b) => a.d - b.d)[0];
      const novo = quem && quem.d < 1.7 ? quem.id : null;
      if (novo !== vivos.current.perto) setPerto(novo);
    };
    return () => { m.fechar(); mundo.current = null; };
  }, []);

  useEffect(() => {
    if (!criando || !mundo.current) return;
    mundo.current.terreno = gerar(modelo, semente);
    mundo.current.atualizar();
    mundo.current.subida = 0;
    vestir();
  }, [criando, modelo, semente]);
  useEffect(() => { if (mundo.current) mundo.current.noite = noite ? 1 : 0; }, [noite]);
  useEffect(() => { vestir(); }, [noMapa, criando]);
  useEffect(() => {
    const m = mundo.current, g = noMapa.find((x) => x.l.id === id);
    if (!m || !g || andando || criando || arrastando.current) return;
    const dist = Math.min(m.camera.dist, 9), recuo = matchMedia("(max-width: 1000px)").matches ? dist * 0.36 : 0;
    Object.assign(m.camera, { x: g.x + Math.sin(m.camera.giro) * recuo, z: g.z + Math.cos(m.camera.giro) * recuo, dist, inclina: Math.max(m.camera.inclina, recuo ? 0.6 : 0) });
  }, [id, andando, criando]);
  useEffect(() => { if (mundo.current && ferramenta !== "olhar") mundo.current.camera.inclina = Math.max(mundo.current.camera.inclina, 0.72); if (ferramenta === "olhar" && mundo.current) mundo.current.pincel = null; }, [ferramenta]);

  const salvar = (guardar = false) => {
    const t = mundo.current!.terreno;
    setGuardado({ altura: t.altura.slice(), tinta: t.tinta.slice() });
    enfileirar("PUT", endereco, { dados: guardarTerreno(t), base: revisao.current, ...(guardar ? { guardar: true } : {}) }, (r: { revisao: number; conflito: boolean }) => {
      revisao.current = r.revisao;
      atualizarBase(endereco, r.revisao);
      if (r.conflito) avisar("Este mapa também mudou em outra janela. O de lá ficou em Versões do mapa.");
    });
  };
  const assentar = (todos: boolean) => {
    const t = mundo.current!.terreno, postos = new Map<string, [number, number]>();
    for (const l of [...lugares].sort((a, b) => Number(Boolean(a.pai_id)) - Number(Boolean(b.pai_id)))) {
      if (l.no_mapa_id || (!todos && l.mapa_x === null)) continue;
      const tem = l.mapa_x !== null && l.mapa_y !== null;
      if (tem && (alturaEm(t, l.mapa_x!, l.mapa_y!) > 0.03 || (!todos && guardado && alturaEm(guardado, l.mapa_x!, l.mapa_y!) <= 0))) { postos.set(l.id, [l.mapa_x!, l.mapa_y!]); continue; }
      const p = acharChao(t, [...postos.values()], l.pai_id ? postos.get(l.pai_id) : undefined, numero(l.id));
      postos.set(l.id, p);
      mudar("lugares", l.id, { mapa_x: p[0], mapa_y: p[1] });
    }
  };
  const trazer = (t: Terreno) => {
    const m = mundo.current!;
    setVoltas((v) => [...v.slice(-29), { altura: m.terreno.altura.slice(), tinta: m.terreno.tinta.slice() }]);
    m.terreno = t;
    m.atualizar();
    vestir();
    assentar(false);
    salvar(true);
    avisar("O mapa voltou. O de agora ficou guardado nas versões.");
  };
  const usar = () => {
    const m = mundo.current!;
    assentar(true);
    setCriando(false);
    setVoltas([]);
    Object.assign(m.camera, { z: 0, inclina: 0.46 });
    salvar(true);
  };
  const desfazer = () => {
    const ultima = voltas.at(-1);
    if (!ultima || !mundo.current) return;
    mundo.current.terreno = ultima;
    mundo.current.atualizar();
    vestir();
    setVoltas(voltas.slice(0, -1));
    salvar();
  };
  const andar = (alvo?: { x: number; z: number }) => {
    const m = mundo.current!, g = alvo ?? noMapa.find((x) => x.l.id === id) ?? noMapa.find((x) => x.tipo !== "nome") ?? noMapa[0] ?? { x: m.camera.x, z: m.camera.z };
    let melhor = 0, nota = -Infinity;
    let longe = 1.5;
    for (let a = 0; a < 6.28 * 3; a += 0.26) {
      const d = 1.5 + Math.floor(a / 6.28) * 0.35, x = g.x + Math.sin(a) * d, z = g.z + Math.cos(a) * d, h = alturaEm(m.terreno, x, z), n = (m.podeFicar(x, z) ? 5 : 0) - d * 0.4 + (h > 0 ? 3 : 0) - Math.abs(h - alturaEm(m.terreno, g.x, g.z)) + Math.cos(a - 0.34) * 0.8;
      if (n > nota) { nota = n; melhor = a; longe = d; }
    }
    Object.assign(m.camera, { x: g.x + Math.sin(melhor) * longe, z: g.z + Math.cos(melhor) * longe, giro: melhor, inclina: 0.02 });
    m.andando = true;
    setFerramenta("olhar");
    setAndando(true);
    m.aoAndar(m.camera.x, m.camera.z);
  };
  const voltar = () => {
    const m = mundo.current!;
    m.andando = false;
    m.passos = { frente: 0, lado: 0 };
    Object.assign(m.camera, { dist: 13, inclina: 0.5 });
    setAndando(false);
    setPerto(null);
  };
  const recomecar = () => {
    ir(caminho(livro.id, "lugares"));
    setFerramenta("olhar");
    Object.assign(mundo.current!.camera, { x: 0, z: 3.6, dist: 23, inclina: 0.3, giro: -0.3 });
    setSortes([{ modelo, semente: acaso() }]);
    setCriando(true);
  };
  const foto = async () => {
    const imagem = await mundo.current!.foto(noMapa.map((g) => ({ nome: g.l.nome, x: g.x, z: g.z })), livro.titulo);
    if (!imagem) return avisar("Não consegui criar a imagem do mapa.");
    baixar(imagem, `Mapa de ${livro.titulo.replace(/[\\/:*?"<>|]/g, "")}.png`);
  };

  useEffect(() => {
    if (!andando) return;
    const teclas = new Set<string>();
    const medir = () => { const s = (...k: string[]) => (k.some((x) => teclas.has(x)) ? 1 : 0); if (mundo.current) mundo.current.passos = { frente: s("arrowup", "w") - s("arrowdown", "s"), lado: s("arrowright", "d") - s("arrowleft", "a") }; };
    const desce = (e: KeyboardEvent) => { if (e.key === "Escape") return voltar(); const k = e.key.toLowerCase(); if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) { e.preventDefault(); teclas.add(k); medir(); } };
    const sobe = (e: KeyboardEvent) => { teclas.delete(e.key.toLowerCase()); medir(); };
    const solta = () => { teclas.clear(); medir(); };
    addEventListener("keydown", desce); addEventListener("keyup", sobe); addEventListener("blur", solta);
    return () => { removeEventListener("keydown", desce); removeEventListener("keyup", sobe); removeEventListener("blur", solta); };
  }, [andando]);

  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef({ pintando: false, andou: 0, antes: null as Terreno | null, pinca: 0, meio: [0, 0] });
  const raio = FINOS.includes(ferramenta) ? tamanho * 0.32 : tamanho;
  const pintar = (x: number, y: number) => {
    const m = mundo.current!, p = m.tocar(x, y);
    m.pincel = p && [p[0], p[1], raio];
    if (p && gesto.current.pintando && ferramenta !== "olhar") {
      const mudou = pincelar(m.terreno, ferramenta, p[0], p[1], raio);
      if (mudou.relevo || mudou.tinta) m.atualizar();
      if (mudou.tinta) vestir();
    }
  };
  useEffect(() => {
    if (ferramenta === "olhar" || FINOS.includes(ferramenta)) return;
    const relogio = setInterval(() => { const d = [...dedos.current.values()][0]; if (gesto.current.pintando && d) pintar(d.x, d.y); }, 45);
    return () => clearInterval(relogio);
  }, [ferramenta, tamanho]);
  const mover = (dx: number, dy: number) => {
    const c = mundo.current!.camera, v = c.dist * 0.0014, s = Math.sin(c.giro), k = Math.cos(c.giro);
    c.x = limita(c.x - (dx * k + dy * s) * v, -9, 9);
    c.z = limita(c.z - (-dx * s + dy * k) * v, -9, 9);
  };
  const girar = (dx: number, dy: number) => {
    const c = mundo.current!.camera, sinal = andando ? 1 : -1;
    c.giro += dx * 0.0048 * sinal * (andando ? 1 : 1);
    c.inclina = limita(c.inclina + dy * 0.004 * (andando ? -1 : 1), andando ? -0.9 : 0.06, andando ? 0.9 : 1.5);
  };
  const desce = (e: Toque) => {
    if (!mundo.current) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    (document.activeElement as HTMLElement | null)?.blur();
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesto.current;
    g.andou = 0;
    if (dedos.current.size === 2) {
      if (g.pintando && g.antes) { mundo.current.terreno = g.antes; mundo.current.atualizar(); vestir(); }
      g.pintando = false; g.antes = null; g.pinca = 0;
    } else if (ferramenta !== "olhar" && !andando && !criando && e.button === 0 && !e.shiftKey) {
      const t = mundo.current.terreno;
      g.antes = { altura: t.altura.slice(), tinta: t.tinta.slice() };
      g.pintando = true;
      pintar(e.clientX, e.clientY);
    }
  };
  const move = (e: Toque) => {
    const m = mundo.current, d = dedos.current.get(e.pointerId), g = gesto.current;
    if (!m) return;
    if (!d) { if (ferramenta !== "olhar" && !andando && !criando) { const p = m.tocar(e.clientX, e.clientY); m.pincel = p && [p[0], p[1], raio]; } return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    g.andou += Math.abs(dx) + Math.abs(dy);
    if (dedos.current.size === 2) {
      const [a, b] = [...dedos.current.values()], vao = Math.hypot(a.x - b.x, a.y - b.y), meio = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      if (g.pinca) { m.camera.dist = limita((m.camera.dist * g.pinca) / vao, 2.6, 30); mover(meio[0] - g.meio[0], meio[1] - g.meio[1]); }
      g.pinca = vao; g.meio = meio;
    } else if (g.pintando) {
      const passos = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 14));
      if (FINOS.includes(ferramenta)) for (let i = 1; i <= passos; i++) pintar(d.x + (dx * i) / passos, d.y + (dy * i) / passos);
      else pintar(e.clientX, e.clientY);
    } else if (!andando && (e.shiftKey || e.buttons === 4)) mover(dx, dy);
    else girar(dx, dy);
  };
  const solta = (e: Toque) => {
    const g = gesto.current, m = mundo.current;
    if (!dedos.current.delete(e.pointerId) || !m) return;
    g.pinca = 0;
    if (g.pintando) {
      const antes = g.antes!;
      g.pintando = false; g.antes = null;
      if (antes.altura.some((v, i) => v !== m.terreno.altura[i]) || antes.tinta.some((v, i) => v !== m.terreno.tinta[i])) { setVoltas((v) => [...v.slice(-29), antes]); salvar(); }
    } else if (g.andou < 6 && colocar !== null) {
      const p = m.tocar(e.clientX, e.clientY);
      if (!p) return avisar("Toque dentro do mapa.");
      if (colocar) { mudar("lugares", colocar, { mapa_x: p[0], mapa_y: p[1] }); ir(caminho(livro.id, "lugares", colocar)); setColocar(null); } else setPonto(p);
    } else if (g.andou < 6 && !andando && !criando && ferramenta === "olhar" && id) ir(caminho(livro.id, "lugares"));
    if (e.pointerType !== "mouse") m.pincel = null;
  };
  useEffect(() => {
    const e = area.current!, roda = (w: WheelEvent) => { if (!(w.target instanceof HTMLCanvasElement) || !mundo.current || vivos.current.andando) return; w.preventDefault(); const c = mundo.current.camera; c.dist = limita(c.dist * Math.exp(w.deltaY * 0.0011), 2.6, 30); };
    e.addEventListener("wheel", roda, { passive: false });
    return () => e.removeEventListener("wheel", roda);
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !(e.target as Element).closest("input,textarea")) { e.preventDefault(); desfazer(); } if (e.key === "Escape") setColocar(null); };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  });
  const levarPino = (e: Toque, quem: string) => {
    const inicio = [e.clientX, e.clientY], botao = e.currentTarget as HTMLElement;
    let andou = false, ultimo: [number, number] | null = null;
    botao.setPointerCapture(e.pointerId);
    const anda = (m: PointerEvent) => { if (Math.hypot(m.clientX - inicio[0], m.clientY - inicio[1]) > 7) andou = true; if (!andou || !mundo.current) return; const p = mundo.current.tocar(m.clientX, m.clientY + 26); if (p) { ultimo = p; arrastando.current = quem; botao.classList.add("leva"); const g = vivos.current.noMapa.find((x) => x.l.id === quem)!; g.x = p[0]; g.z = p[1]; vestir(); } };
    const fim = () => { botao.removeEventListener("pointermove", anda); botao.classList.remove("leva"); if (ultimo) { mudar("lugares", quem, { mapa_x: ultimo[0], mapa_y: ultimo[1] }); setTimeout(() => (arrastando.current = null), 50); } else ir(caminho(livro.id, "lugares", quem)); };
    botao.addEventListener("pointermove", anda);
    botao.addEventListener("pointerup", fim, { once: true });
  };

  const vizinho = perto && lugares.find((l) => l.id === perto);
  const moradores = perto ? dados.personagem_lugar.filter((x) => x.lugar_id === perto).flatMap((x) => dados.personagens.find((p) => p.id === x.personagem_id)?.nome ?? []) : [];
  if (falhou) return <div className="vazio" style={{ margin: 24 }}><h2>Este navegador não abre o mapa em 3D</h2><p>Seus lugares continuam na lista. Para usar o mapa, tente em outro navegador.</p></div>;
  return (
    <div ref={area} className={`atlas${noite ? " noturno" : ""}${andando ? " andando" : ""}${colocar !== null ? " mirando" : ""}`}>
      <canvas ref={tela} aria-label="Mapa do mundo da história" onPointerDown={desce} onPointerMove={move} onPointerUp={solta} onPointerCancel={solta} onPointerLeave={() => { if (mundo.current && !dedos.current.size) mundo.current.pincel = null; }} onContextMenu={(e) => e.preventDefault()} />
      {!criando && noMapa.map(({ l }) => (
        <button key={l.id} type="button" ref={(e) => { if (e) pinos.current.set(l.id, e); else pinos.current.delete(l.id); }} className="pino" aria-current={l.id === id ? "true" : undefined} style={{ pointerEvents: andando || ferramenta !== "olhar" ? "none" : undefined }} onPointerDown={(e) => { e.stopPropagation(); if (e.button === 0) levarPino(e, l.id); }} onClick={(e) => e.detail === 0 && ir(caminho(livro.id, "lugares", l.id))}>{l.nome || "Sem nome"}</button>
      ))}
      {criando ? (
        <div className="genese">
          <h2>Que mundo é o seu?</h2>
          <div className="fila">{MODELOS.map(([m, nome]) => <button key={m} type="button" className="b c" aria-pressed={m === modelo} onClick={() => setSortes([...sortes, { modelo: m, semente }])}>{nome}</button>)}</div>
          <div className="fila"><button type="button" className="b p g" onClick={usar}>Usar este mundo</button>{modelo !== "mar" && <button type="button" className="b q" onClick={() => setSortes([...sortes, { modelo, semente: acaso() }])}><Ic n="sortear" />Sortear outro</button>}<button type="button" className="b q" disabled={sortes.length < 2} onClick={() => setSortes(sortes.slice(0, -1))}><Ic n="desfazer" />Anterior</button>{guardado && <button type="button" className="b q" onClick={() => { const m = mundo.current!; m.terreno = { altura: guardado.altura.slice(), tinta: guardado.tinta.slice() }; m.atualizar(); m.camera.z = 0; setCriando(false); }}>Cancelar</button>}</div>
          <p>{guardado ? "O mundo de agora fica guardado em Versões do mapa." : "Depois você ergue montanhas, planta florestas e abre rios com o mouse ou o dedo."}</p>
        </div>
      ) : andando ? (
        <>
          <button type="button" className="b p volta-mapa" onClick={voltar}><Ic n="volta" />Voltar ao mapa</button>
          {noMapa.length > 1 && <div className="ir-para"><Mais rotulo="Ir para outro lugar" classe="b c" lado="esq" opcoes={noMapa.filter((g) => g.l.id !== perto).map((g) => ({ icone: "lugar", nome: g.l.nome || "Sem nome", fazer: () => andar(g) }))}><Ic n="lugar" />Ir para</Mais></div>}
          <div className="legenda-mundo" role="status">{vizinho ? <div key={vizinho.id}><h2>{vizinho.nome}</h2>{vizinho.descricao.trim() && <p>{resumir(vizinho.descricao, 170)}</p>}{moradores.length > 0 && <p><b>Quem vive aqui:</b> {moradores.join(", ")}</p>}</div> : <p className="dica"><span className="so-mouse">Ande com as setas ou W A S D. Arraste para olhar em volta.</span><span className="so-toque">Segure Andar para seguir em frente. Arraste para olhar em volta.</span></p>}</div>
          <button type="button" className="b p g segura" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mundo.current!.passos = { frente: 1, lado: 0 }; }} onPointerUp={() => (mundo.current!.passos = { frente: 0, lado: 0 })} onPointerCancel={() => (mundo.current!.passos = { frente: 0, lado: 0 })} onContextMenu={(e) => e.preventDefault()}>Andar</button>
        </>
      ) : (
        <>
          {colocar === null ? (
            <div className="acoes-mapa"><button type="button" className="b p" onClick={() => { setFerramenta("olhar"); setColocar(""); }}><Ic n="mais" />Novo lugar</button>{fora[0] && <button type="button" className="b c" onClick={() => { setFerramenta("olhar"); setColocar(fora[0].id); }}>Colocar {fora[0].nome || "Sem nome"} no mapa</button>}</div>
          ) : <div className="acoes-mapa"><span className="fala-mapa">Toque onde {colocar ? `fica ${lugares.find((l) => l.id === colocar)?.nome}` : "o lugar fica"}</span><button type="button" className="b c" onClick={() => setColocar(null)}>Cancelar</button></div>}
          <div className="oficina-mapa" role="toolbar" aria-label="Ferramentas do mapa">
            <div>{FERRAMENTAS.map(([f, nome, icone]) => <button key={f} type="button" aria-pressed={f === ferramenta} onClick={() => { setColocar(null); setFerramenta(f); if (f !== "olhar" && id) ir(caminho(livro.id, "lugares")); }}><Ic n={icone} />{nome}</button>)}</div>
            <div className="extras">{ferramenta !== "olhar" && TAMANHOS.map(([t, nome], i) => <button key={t} type="button" className="bola" aria-label={nome} title={nome} aria-pressed={t === tamanho} onClick={() => setTamanho(t)}><i style={{ width: 8 + i * 7, height: 8 + i * 7 }} /></button>)}<button type="button" className="bola" aria-label="Desfazer" title="Desfazer" disabled={!voltas.length} onClick={desfazer}><Ic n="desfazer" /></button></div>
          </div>
          {aberto && <aside className="ficha-mapa" aria-label={aberto.nome}><button type="button" className="b q i fecha" aria-label="Fechar" onClick={() => ir(caminho(livro.id, "lugares"))}><Ic n="fechar" /></button><Detalhe key={aberto.id} lugar={aberto} criarDentro={() => setColocar("")}><div className="fila"><button type="button" className="b p" onClick={() => andar(noMapa.find((g) => g.l.id === aberto.id))}><Ic n="pegadas" />Entrar neste lugar</button></div><label className="campo">Como aparece no mapa<select className="leve" value={tipoDe(aberto, lugares.some((o) => o.pai_id === aberto.id))} onChange={(e) => mudar("lugares", aberto.id, { mapa_tipo: e.target.value })}>{TIPOS.map(([t, nome]) => <option key={t} value={t}>{nome}</option>)}</select></label></Detalhe></aside>}
        </>
      )}
      <div className="ceu-mapa">
        {!andando && !criando && <button type="button" className="b c" onClick={() => andar()}><Ic n="pegadas" />Caminhar</button>}
        <button type="button" className="b c i" aria-label={noite ? "Ver de dia" : "Ver à noite"} title={noite ? "Ver de dia" : "Ver à noite"} onClick={() => setNoite(!noite)}><Ic n={noite ? "sol" : "lua"} /></button>
        {!andando && !criando && <Mais rotulo="Opções do mapa" classe="b c i" opcoes={[{ icone: "tudo", nome: "Ver o mundo inteiro", fazer: () => Object.assign(mundo.current!.camera, { x: 0, z: 0, dist: 20, giro: -0.3, inclina: 0.46 }) }, { icone: "baixar", nome: "Baixar imagem", fazer: () => void foto() }, { icone: "relogio", nome: "Versões do mapa", fazer: () => setVersoes(true) }, { icone: "sortear", nome: "Criar outro mundo", fazer: recomecar }]} />}
      </div>
      {ponto && <PedirNome titulo="Novo lugar" rotulo="Nome" exemplo="Pode ser provisório" acao="Criar lugar" fechar={() => { setPonto(null); setColocar(null); }} criar={async (nome) => ir(caminho(livro.id, "lugares", await criar("lugares", { nome, pai_id: aberto?.id ?? null, mapa_x: ponto[0], mapa_y: ponto[1] })))}>{aberto && <p className="suave">Fica dentro de {aberto.nome}.</p>}</PedirNome>}
      {versoes && <Versoes endereco={endereco} fechar={() => setVersoes(false)} usar={trazer} />}
    </div>
  );
}

function Versoes({ endereco, fechar, usar }: { endereco: string; fechar: () => void; usar: (t: Terreno) => void }) {
  const [lista, setLista] = useState<{ id: string; criado_em: string; terreno: Terreno }[] | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    esvaziar().then(() => pedir<VersaoDoMapa[]>("GET", `${endereco}/versoes`)).then((l) => setLista(l.flatMap((v) => { const terreno = abrirTerreno(v.dados); return terreno ? [{ ...v, terreno }] : []; })), (motivo: Error) => setErro(motivo.message));
  }, [endereco]);
  return (
    <Janela larga titulo="Versões do mapa" fechar={fechar}>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      {lista?.length === 0 && <p>Ainda não há versões anteriores. A Lunar guarda uma enquanto você mexe no mapa, e sempre que você troca de mundo.</p>}
      {lista && lista.length > 0 && <ul className="mapas-antigos">{lista.map((v) => <li key={v.id}><button type="button" onClick={() => (usar(v.terreno), fechar())}><Miniatura terreno={v.terreno} /><b>{new Date(v.criado_em).toLocaleString("pt-BR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</b><span>Voltar para este</span></button></li>)}</ul>}
      <button type="button" className="b c inicio" onClick={fechar}>Fechar</button>
    </Janela>
  );
}
