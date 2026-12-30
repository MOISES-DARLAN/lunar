import { FLORESTA, MAR, N, fixo, paraMundo, sorteio } from "../../compartilhado/terreno.ts";
import type { Terreno } from "../../compartilhado/terreno.ts";

export const CAMPOS = 12;
export type Tipo = "nome" | "casa" | "vila" | "cidade" | "castelo" | "farol" | "ruinas";
export const TIPOS: [Tipo, string][] = [["nome", "Só o nome"], ["casa", "Casa"], ["vila", "Vila"], ["cidade", "Cidade"], ["castelo", "Castelo"], ["farol", "Farol ou torre"], ["ruinas", "Ruínas"]];

export function tipoDe(l: { nome: string; descricao: string; pai_id: string | null; mapa_tipo: string }, temDentro: boolean): Tipo {
  if (TIPOS.some(([t]) => t === l.mapa_tipo)) return l.mapa_tipo as Tipo;
  const nome = l.nome.toLowerCase();
  if (/farol|torre/.test(nome)) return "farol";
  if (/castelo|forte|pal[aá]cio/.test(nome)) return "castelo";
  if (/ru[ií]na|templo/.test(nome)) return "ruinas";
  if (/cidade|capital/.test(nome) || /^(uma? |a )?(cidade|capital)/i.test(l.descricao.trim())) return "cidade";
  if (/vila|aldeia/.test(nome) || /^(uma? |a )?(vila|aldeia)/i.test(l.descricao.trim())) return "vila";
  if (/casa|cabana|fazenda|cais|porto/.test(nome)) return "casa";
  if (/serra|monte|montanha|floresta|mar\b|rio\b|reino|mundo|deserto|bosque/.test(nome) || (temDentro && !l.pai_id)) return "nome";
  return "vila";
}

export const cor = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const PAREDE = cor("#F4EBDD"), PEDRA = cor("#C9C2DA"), ESCURA = cor("#8F86AE"), TELHADOS = ["#E2B22B", "#8570BF", "#C9738A", "#2C6B75"].map(cor), VERDES = ["#2C6B75", "#1F5A60", "#3C8576"].map(cor), LUZ = cor("#F7D154");
const TRONCO = cor("#6D5650");

export type Posto = { x: number; z: number; tipo: Tipo; semente: number };
const QUADRA = 0.5;
const chave = (x: number, z: number) => Math.floor(x / QUADRA) * 4096 + Math.floor(z / QUADRA);

export class Solidos {
  private quadras = new Map<number, number[]>();
  private pisos: { x: number; z: number; giro: number; meio: number; largo: number; altura: (u: number) => number }[] = [];

  piso(x: number, z: number, giro: number, meio: number, largo: number, altura: (u: number) => number) {
    this.pisos.push({ x, z, giro, meio, largo, altura });
  }

  chao(x: number, z: number): number {
    let alto = -Infinity;
    for (const p of this.pisos) {
      const c = Math.cos(p.giro), s = Math.sin(p.giro), dx = x - p.x, dz = z - p.z, u = dx * c + dz * s, v = -dx * s + dz * c;
      if (Math.abs(u) <= p.meio && Math.abs(v) <= p.largo) alto = Math.max(alto, p.altura(u));
    }
    return alto;
  }

  por(x: number, z: number, raio: number) {
    const folga = raio + 0.14;
    for (let a = Math.floor((x - folga) / QUADRA); a <= Math.floor((x + folga) / QUADRA); a++) for (let b = Math.floor((z - folga) / QUADRA); b <= Math.floor((z + folga) / QUADRA); b++) {
      const k = a * 4096 + b, lista = this.quadras.get(k);
      if (lista) lista.push(x, z, raio);
      else this.quadras.set(k, [x, z, raio]);
    }
  }

  afastar(x: number, z: number, corpo: number): [number, number] {
    for (let vez = 0; vez < 3; vez++) {
      const lista = this.quadras.get(chave(x, z));
      if (!lista) return [x, z];
      let livre = true;
      for (let i = 0; i < lista.length; i += 3) {
        const dx = x - lista[i], dz = z - lista[i + 1], d = Math.hypot(dx, dz), falta = lista[i + 2] + corpo - d;
        if (falta > 1e-6) { const n = d || 1; x += ((d ? dx : 1) / n) * falta; z += (dz / n) * falta; livre = false; }
      }
      if (livre) return [x, z];
    }
    return [x, z];
  }

  livre(x: number, z: number, corpo: number): boolean {
    const lista = this.quadras.get(chave(x, z)) ?? [];
    for (let i = 0; i < lista.length; i += 3) if (Math.hypot(x - lista[i], z - lista[i + 1]) < lista[i + 2] + corpo - 1e-4) return false;
    return true;
  }
}

export function construir(t: Terreno, lugares: Posto[]): { pecas: Float32Array; solidos: Solidos } {
  let p = new Float32Array(CAMPOS * 4096), n = 0;
  const solidos = new Solidos();
  const peca = (x: number, y: number, z: number, l: number, a: number, f: number, topo: number, giro: number, c: number[], brilho = 0) => {
    if (n + CAMPOS > p.length) { const maior = new Float32Array(p.length * 2); maior.set(p); p = maior; }
    p[n] = x; p[n + 1] = y; p[n + 2] = z; p[n + 3] = l; p[n + 4] = a; p[n + 5] = f; p[n + 6] = topo; p[n + 7] = giro; p[n + 8] = c[0]; p[n + 9] = c[1]; p[n + 10] = c[2]; p[n + 11] = brilho;
    n += CAMPOS;
  };
  const casa = (x: number, z: number, e: number, giro: number, telha: number[]) => { solidos.por(x, z, 0.115 * e); peca(x, -0.05, z, 0.19 * e, 0.17 * e + 0.05, 0.15 * e, 1, giro, PAREDE, 1); peca(x, 0.17 * e, z, 0.24 * e, 0.13 * e, 0.2 * e, 0.02, giro, telha); };
  const torre = (x: number, z: number, l: number, a: number, telha: number[]) => { solidos.por(x, z, l * 0.62); peca(x, -0.1, z, l, a + 0.1, l, 0.86, 0.3, PEDRA, 0.6); peca(x, a, z, l * 1.25, l * 1.1, l * 1.25, 0, 0.3, telha); };
  for (const g of lugares) {
    const s = sorteio(g.semente), telha = () => TELHADOS[Math.floor(s() * 4)], { x, z } = g;
    if (g.tipo === "casa") casa(x, z, 1.25, s() * 3, telha());
    if (g.tipo === "vila" || g.tipo === "cidade") {
      const casas = g.tipo === "vila" ? 8 : 24;
      for (let i = 0; i < casas; i++) { const a = i * 2.4 + s(), r = 0.2 + Math.sqrt(i) * 0.215; casa(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.85 + s() * 0.4, s() * 3, telha()); }
      if (g.tipo === "cidade") torre(x, z, 0.17, 0.62, TELHADOS[1]);
    }
    if (g.tipo === "castelo") {
      solidos.por(x, z, 0.33);
      peca(x, -0.1, z, 0.5, 0.42, 0.5, 0.94, 0.3, PEDRA, 0.6); torre(x, z, 0.24, 0.74, TELHADOS[1]);
      for (let i = 0; i < 4; i++) { const a = 0.3 + 0.785 + i * 1.571; torre(x + Math.cos(a) * 0.36, z - Math.sin(a) * 0.36, 0.15, 0.48, TELHADOS[0]); }
    }
    if (g.tipo === "farol") {
      solidos.por(x, z, 0.17);
      peca(x, -0.1, z, 0.26, 0.5, 0.26, 0.84, 0.4, PAREDE); peca(x, 0.4, z, 0.218, 0.14, 0.218, 0.95, 0.4, TELHADOS[3]); peca(x, 0.54, z, 0.2, 0.2, 0.2, 0.9, 0.4, PAREDE);
      peca(x, 0.74, z, 0.15, 0.12, 0.15, 1, 0.4, LUZ, 2); peca(x, 0.86, z, 0.24, 0.13, 0.24, 0, 0.4, TELHADOS[3]); casa(x + 0.27, z + 0.12, 0.9, 0.5, TELHADOS[0]);
    }
    if (g.tipo === "ruinas") for (let i = 0; i < 9; i++) { const a = i * 0.7; solidos.por(x + Math.cos(a) * 0.38, z + Math.sin(a) * 0.38, 0.06); peca(x + Math.cos(a) * 0.38, -0.05, z + Math.sin(a) * 0.38, 0.09, 0.1 + s() * 0.36, 0.09, 0.92, a, i % 2 ? PEDRA : ESCURA); }
  }
  const povoados = lugares.filter((g) => g.tipo !== "nome");
  for (let k = 0; k < N * N; k++) {
    if (t.tinta[k] !== FLORESTA || t.altura[k] <= MAR + 1) continue;
    const s = (qual: number) => fixo(k, qual, 11), x = paraMundo((k % N) + (s(1) - 0.5) * 0.9), z = paraMundo(Math.floor(k / N) + (s(2) - 0.5) * 0.9), a = 0.2 + s(3) * 0.2, giro = s(4) * 3, c = VERDES[Math.floor(s(5) * 3)];
    if (povoados.some((g) => Math.hypot(g.x - x, g.z - z) < (g.tipo === "cidade" ? 1.35 : g.tipo === "vila" ? 1 : 0.8))) continue;
    solidos.por(x, z, 0.03);
    peca(x, -0.03, z, 0.025, 0.1, 0.025, 1, giro, TRONCO); peca(x, 0.05, z, a * 0.52, a, a * 0.52, 0, giro, c);
  }
  return { pecas: p.slice(0, n), solidos };
}
