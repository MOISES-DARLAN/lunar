import { ESTRADA, FLORESTA, MAR, N, alturaEm, fixo, paraGrade, paraMundo, sorteio } from "../../compartilhado/terreno.ts";
import type { Obra, Terreno, TipoDeObra } from "../../compartilhado/terreno.ts";
import { CAMPOS, Solidos, cor } from "./construcoes.ts";

export type ModeloDentro = "vila" | "cidade" | "castelo" | "porto" | "floresta" | "campo";
export const MODELOS_DENTRO: [ModeloDentro, string][] = [["vila", "Vila"], ["cidade", "Cidade murada"], ["castelo", "Castelo"], ["porto", "Porto"], ["floresta", "Floresta"], ["campo", "Campo vazio"]];
export const PALETA: [TipoDeObra, string][] = [["casa", "Casa"], ["sobrado", "Sobrado"], ["templo", "Torre do sino"], ["torre", "Torre"], ["farol", "Farol"], ["muro", "Muro"], ["portao", "Portão"], ["fonte", "Fonte"], ["barraca", "Barraca"], ["lampiao", "Lampião"], ["fogueira", "Fogueira"], ["horta", "Horta"], ["trigo", "Trigo"], ["ponte", "Ponte"], ["barco", "Barco"], ["pedra", "Pedra"]];
export const NA_AGUA: TipoDeObra[] = ["ponte", "pier", "barco"];
export const PORTE: Record<TipoDeObra, number> = { casa: 0.34, sobrado: 0.36, templo: 0.75, torre: 0.26, torreao: 0.95, farol: 0.36, fonte: 0.24, barraca: 0.24, lampiao: 0.12, horta: 0.65, trigo: 0.65, muro: 0.45, portao: 0.6, ponte: 1, pier: 0.8, barco: 0.4, pedra: 0.18, fogueira: 0.2 };

export const ALTURAS: Partial<Record<TipoDeObra, number>> = { casa: 0.62, sobrado: 0.9, templo: 1.7, torre: 1.6, torreao: 2, farol: 1.9, fonte: 0.35, barraca: 0.38, lampiao: 0.52, muro: 0.7, portao: 1.2, pedra: 0.6, ponte: 0.4, pier: 0.4, barco: 0.6 };

export function modeloPara(l: { nome: string; descricao: string }): ModeloDentro {
  const t = `${l.nome} ${l.descricao.slice(0, 60)}`.toLowerCase();
  if (/castelo|forte|pal[aá]cio/.test(t)) return "castelo";
  if (/porto|cais/.test(l.nome.toLowerCase())) return "porto";
  if (/floresta|bosque|mata|selva/.test(t)) return "floresta";
  if (/cidade|capital/.test(t)) return "cidade";
  return "vila";
}

type P = [number, number];
const tamanho = (p: P[]) => p.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), 0);
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

type Planta = { ruas: P[][]; praca: number; relevo: (x: number, z: number) => number; mata: (x: number, z: number) => boolean; casa?: { ate: number; alto: number; pode?: (x: number, z: number) => boolean }; postes?: boolean; obras: (por: (tipo: TipoDeObra, x: number, z: number, giro?: number) => void) => void };

function planta(modelo: ModeloDentro, sorte: () => number): Planta {
  const treme = (r: P[][], q = 0.5): P[][] => r.map((l) => l.map(([x, z], i) => (i === 0 || i === l.length - 1 ? [x, z] : [x + (sorte() - 0.5) * q, z + (sorte() - 0.5) * q])));
  const fase = sorte() * 6, campo = (x: number, z: number) => 13 + Math.sin(x * 0.7 + fase) * Math.cos(z * 0.6 + fase) * 3;
  const longe = (x: number, z: number) => Math.max(0, Math.hypot(x, z) - 6);
  const feira = (por: (t: TipoDeObra, x: number, z: number, g?: number) => void, n = 4) => { const a0 = sorte() * 6; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.28 + 0.4; por("barraca", Math.cos(a) * 1.05, Math.sin(a) * 1.05, a + 1.571); } for (let i = 0; i < 4; i++) { const a = a0 + i * 1.571; por("lampiao", Math.cos(a) * 1.4, Math.sin(a) * 1.4); } };
  if (modelo === "cidade") {
    const R = 6.9, ruas = treme([[[-7.9, 0], [-3.4, 0.2], [0, 0]], [[0, 0], [3.4, -0.2], [7.9, 0]], [[0, 0], [0.2, 3.4], [0, 7.9]], [[0, -7.9], [-0.2, -3.4], [0, 0]], ...[2.6, 4.6].flatMap((r) => [0, 1, 2, 3].map((q) => [0, 1, 2, 3, 4].map((i) => { const a = ((q + i / 4) * Math.PI) / 2; return [Math.cos(a) * r, Math.sin(a) * r] as P; }))) ], 0.15);
    return { ruas, praca: 1.5, relevo: campo, mata: (x, z) => Math.hypot(x, z) > 8.1 && Math.abs(x) > 0.8 && Math.abs(z) > 0.8, casa: { ate: 6.1, alto: 0.6 }, postes: true, obras: (por) => {
      por("fonte", 0, 0); feira(por, 6); por("templo", -1.15, -1.75, 0.5);
      const n = 44;
      for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R; if (Math.min(Math.abs(x), Math.abs(z)) > 0.62) por("muro", x, z, a + Math.PI / 2); if (i % 6 === 2) por("torre", Math.cos(a + 0.07) * R, Math.sin(a + 0.07) * R); }
      for (const a of [0, 1, 2, 3]) por("portao", Math.round(Math.cos((a * Math.PI) / 2)) * R, Math.round(Math.sin((a * Math.PI) / 2)) * R, (a * Math.PI) / 2 + Math.PI / 2);
    } };
  }
  if (modelo === "castelo") {
    const anel = Array.from({ length: 9 }, (_, i) => { const a = -0.5 + (i / 8) * 4.1; return [Math.cos(a) * 7.7, Math.sin(a) * 7.7] as P; });
    return { ruas: [[[0, 9], [0, 7.6], [0, 5.7], [0, 2.9], [0, 0.6]], ...treme([anel], 0.4)], praca: 1.4, relevo: (x, z) => {
      const r = Math.hypot(x, z), ladeira = suave(0.95, 0.5, Math.abs(x)) * (z > 0 ? 1 : 0), alto = 62 - 49 * suave(4.3, 5, r), rampa = 62 - 49 * Math.min(1, Math.max(0, (z - 3) / 2)), base = r < 5.1 ? alto * (1 - ladeira) + rampa * ladeira : campo(x, z);
      return base - (base + 14) * suave(5.05, 5.3, r) * (1 - suave(6, 6.25, r));
    }, mata: (x, z) => Math.hypot(x, z) > 8.6 && Math.abs(x) > 0.7, casa: { ate: 8.6, alto: 0.15, pode: (x, z) => Math.hypot(x, z) > 6.8 }, obras: (por) => {
      const m = 2.9;
      por("torreao", 0, -1.3); por("fonte", 0, 0.75); por("barraca", -1.7, 1.7, 0.8); por("barraca", 1.7, 1.7, -0.8); por("casa", -2.15, 0.1, -1.571); por("casa", 2.15, 0.1, 1.571); por("casa", -2.15, -1.1, -1.571); por("sobrado", 2.15, -1.1, 1.571);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) por("torre", x * m, z * m);
      for (let i = -2; i <= 2; i++) { por("muro", i * 0.98, -m, 0); por("muro", -m, i * 0.98, 1.571); por("muro", m, i * 0.98, 1.571); if (Math.abs(i) > 0) por("muro", i * 0.98 + Math.sign(i) * 0.05, m, 0); }
      por("portao", 0, m, 0); por("ponte", 0, 5.65, 1.571); por("lampiao", -0.6, 6.9); por("lampiao", 0.6, 6.9); por("lampiao", -0.7, 2.2); por("lampiao", 0.7, 2.2);
    } };
  }
  if (modelo === "porto") {
    const cais = 3.1;
    return { ruas: treme([[[-8.6, 0.2], [-4.6, 0.4], [-1.2, 0], [2.5, 0]], [[2.5, -7.6], [2.5, -3], [2.5, 0], [2.5, 3], [2.5, 7.6]], [[-1.2, 0], [-1.3, 3], [-1, 6.6]], [[-1.2, 0], [-1.1, -3], [-1.3, -6.6]], [[-4.6, 0.4], [-4.5, 3.6], [-1.3, 4]]], 0.3), praca: 0, relevo: (x, z) => { const m = cais + Math.sin(z * 0.5 + fase) * 0.25; return (campo(x, z) + longe(x, z) * (x < 1 ? 7 : 0)) * (1 - suave(m, m + 0.8, x)) - 34 * suave(m, m + 1.4, x); }, mata: (x, z) => x < 1 && Math.hypot(x, z) > 7, casa: { ate: 7.4, alto: 0.35, pode: (x) => x < 2.1 }, postes: true, obras: (por) => {
      for (const z of [-5, -1.8, 1.4, 4.6]) { por("pier", cais + 1.2, z, 0); por("barco", cais + 1.5, z + 0.75, 0.15); if (sorte() > 0.3) por("barco", cais + 1, z - 0.7, 3.3); }
      for (const z of [-3.6, -2.9, 2.7, 3.4]) por("barraca", 2.95, z, 1.571);
      por("farol", 2.6, -8.3); por("templo", -2.35, -1.1, 0); por("fonte", -0.2, -0.9); por("barco", 6.6, 2.2, 0.8); por("barco", 7.3, -4, 2.4);
    } };
  }
  if (modelo === "floresta") {
    const lx = 3.1, lz = 1.4;
    const ruas = treme([[[-9, 2.4], [-5, 1.6], [-1.6, 0.6], [0.4, -1.4], [1.4, -4]], [[-1.6, 0.6], [0.4, 3], [1.4, 5.8], [0.8, 9]]], 1.1);
    return { ruas, praca: 0, relevo: (x, z) => { const d = Math.hypot((x - lx) / 1.25, z - lz), b = campo(x, z) * 1.4 + 6 + Math.sin(x * 1.3 + z + fase) * 4; return b - (b + 16) * suave(1.7, 1.15, d); }, mata: (x, z) => Math.hypot(x + 2.1, z + 0.6) > 1.3 && Math.hypot(x - 1.5, z + 4.8) > 1.5 && Math.hypot((x - lx) / 1.25, z - lz) > 1.9, obras: (por) => {
      por("casa", -2.4, -0.7, 2.6); por("horta", -3.2, -1.4, 0.3); por("fogueira", -1.6, -0.35); por("barco", lx - 0.7, lz + 0.1, 0.6);
      for (let i = 0; i < 9; i++) { const a = i * 0.698; por("pedra", 1.5 + Math.cos(a) * 0.95, -4.8 + Math.sin(a) * 0.95, a); }
      por("fogueira", 1.5, -4.8); por("lampiao", -1.5, 0.95);
    } };
  }
  if (modelo === "campo") return { ruas: [], praca: 0, relevo: campo, mata: (x, z) => Math.hypot(x, z) > 7.6, obras: () => {} };
  const rio = (z: number) => 5.1 + Math.sin(z * 0.42 + fase) * 0.6;
  return { ruas: treme([[[-7.6, 1.2], [-4.4, 0.7], [-1.4, 0.1], [1.4, -0.2], [rio(0.2) - 1.35, 0.2]], [[0, 0], [0.3, 2.4], [-0.3, 4.8], [0.6, 7.6]], [[0, 0], [-0.5, -2.4], [0.3, -4.9], [-0.4, -7.8]], [[-4.4, 0.7], [-4, 3.2], [-0.2, 4.4]], [[-4.4, 0.7], [-4.2, -2.6], [-0.2, -4.2]]]), praca: 1.25, relevo: (x, z) => { const l = longe(x, z), h = campo(x, z) + (x < 3 ? l * l * 4 : l * 4); return h - (h + 16) * (1 - Math.min(1, Math.max(0, (Math.abs(x - rio(z)) - 0.55) / 0.75))); }, mata: (x, z) => Math.hypot(x, z) > 6.6 && Math.abs(x - rio(z)) > 1.7, casa: { ate: 7.2, alto: 0.3, pode: (x, z) => Math.abs(x - rio(z)) > 1.45 }, postes: true, obras: (por) => {
    por("fonte", 0, 0.1); feira(por); por("templo", -0.15, -1.85, 0.15); por("ponte", rio(0.2), 0.2, 0);
    for (const [x, z, t] of [[-5.6, -1.3, 0], [-5.7, 4.2, 1], [-1.7, 6.2, 0], [-2, -5.9, 1], [2.6, 4.4, 0], [2.6, -3.8, 1]]) por(t ? "horta" : "trigo", x, z, 0.1);
  } };
}

export function gerarDentro(modelo: ModeloDentro, semente: number): Terreno {
  const sorte = sorteio(semente), p = planta(modelo, sorte), giro = sorte() * Math.PI * 2, c = Math.cos(giro), s = Math.sin(giro);
  const altura = new Uint8Array(N * N), tinta = new Uint8Array(N * N), obras: Obra[] = [];
  const rua = (x: number, z: number) => { let m = Infinity; for (const r of p.ruas) for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const mx = paraMundo(i), mz = paraMundo(j), x = mx * c + mz * s, z = -mx * s + mz * c, k = j * N + i, beira = Math.min(i, j, N - 1 - i, N - 1 - j);
    altura[k] = Math.max(0, Math.min(beira < 2 ? 56 : 230, Math.round(MAR + p.relevo(x, z) + (p.relevo(x, z) > 3 ? fixo(i, j, semente) - 0.5 : 0))));
    if (altura[k] <= MAR) continue;
    if (rua(x, z) < 0.3 || Math.hypot(x, z) < p.praca) tinta[k] = ESTRADA;
    else if (p.mata(x, z) && rua(x, z) > 0.55) tinta[k] = FLORESTA;
  }
  const por = (tipo: TipoDeObra, x: number, z: number, g = 0) => { const mx = x * c - z * s, mz = x * s + z * c; if (Math.max(Math.abs(mx), Math.abs(mz)) < 9.4) obras.push({ tipo, x: mx, z: mz, giro: g + giro, semente: Math.floor(sorte() * 1e6) }); };
  p.obras(por);
  const cheio = (x: number, z: number, r: number) => { const mx = x * c - z * s, mz = x * s + z * c; return obras.some((o) => Math.hypot(o.x - mx, o.z - mz) < PORTE[o.tipo] + r); };
  for (const r of p.ruas) for (let i = 1; i < r.length; i++) {
    const [a, b] = [r[i - 1], r[i]], d = tamanho([a, b]), u: P = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    if (p.casa) for (let t = 0.35; t < d; t += 0.46) for (const lado of [-1, 1]) {
      const x = a[0] + u[0] * t - u[1] * lado * 0.68, z = a[1] + u[1] * t + u[0] * lado * 0.68, l = Math.hypot(x, z);
      if (l < p.praca + 0.5 || l > p.casa.ate || (p.casa.pode && !p.casa.pode(x, z)) || rua(x, z) < 0.56 || cheio(x, z, 0.42) || sorte() < 0.12) continue;
      por(sorte() < p.casa.alto ? "sobrado" : "casa", x, z, Math.atan2(-u[1] * lado, -u[0] * lado));
    }
    if (p.postes) for (let t = 0.8; t < d; t += 1.9) { const x = a[0] + u[0] * t - u[1] * 0.36, z = a[1] + u[1] * t + u[0] * 0.36; if (Math.hypot(x, z) > p.praca + 0.4 && !cheio(x, z, 0.12)) por("lampiao", x, z); }
  }
  const t = { altura, tinta };
  return { ...t, obras: obras.filter((o) => NA_AGUA.includes(o.tipo) || alturaEm(t, o.x, o.z) > 0.03) };
}

const PAREDES = ["#F4EBDD", "#EAD9C0", "#F1E3E6", "#DCEBEA"].map(cor), TELHAS = ["#E2B22B", "#8570BF", "#C9738A", "#2C6B75", "#B4683F"].map(cor), MADEIRA = cor("#6D5650"), CLARA = cor("#A98A6B"), PEDRA = cor("#C9C2DA"), ESCURA = cor("#8F86AE"), VIDRO = cor("#2C6B75"), LUZ = cor("#F7D154"), VERDES = ["#2C6B75", "#1F5A60", "#3C8576"].map(cor), TRIGO = cor("#E9C55B"), HORTA = cor("#5FA08C"), AGUA = cor("#3E9BA6"), VELA = cor("#F6F2FC"), BRASA = cor("#E98A3A");

export function construirDentro(t: Terreno): { pecas: Float32Array; solidos: Solidos } {
  let p = new Float32Array(CAMPOS * 8192), n = 0;
  const solidos = new Solidos(), chao = (x: number, z: number) => alturaEm(t, x, z);
  const peca = (x: number, y: number, z: number, l: number, a: number, f: number, topo: number, giro: number, c: number[], brilho = 0) => {
    if (n + CAMPOS > p.length) { const maior = new Float32Array(p.length * 2); maior.set(p); p = maior; }
    p[n] = x; p[n + 1] = y; p[n + 2] = z; p[n + 3] = l; p[n + 4] = a; p[n + 5] = f; p[n + 6] = topo; p[n + 7] = giro; p[n + 8] = c[0]; p[n + 9] = c[1]; p[n + 10] = c[2]; p[n + 11] = brilho;
    n += CAMPOS;
  };
  for (const o of t.obras ?? []) {
    const { x, z, giro: g } = o, s = sorteio(o.semente), c = Math.cos(g), e = Math.sin(g), base = chao(x, z);
    if (base <= 0 && !NA_AGUA.includes(o.tipo)) continue;
    const em = (u: number, v: number): P => [x + u * c - v * e, z + u * e + v * c];
    const no = (u: number, v: number, y: number, l: number, a: number, f: number, k: number[], topo = 1, brilho = 0, vira = 0) => { const [m, q] = em(u, v); peca(m, base + y - chao(m, q), q, l, a, f, topo, g + vira, k, brilho); };
    const nivel = (u: number, v: number, y: number, l: number, a: number, f: number, k: number[], topo = 1) => { const [m, q] = em(u, v); peca(m, y - chao(m, q), q, l, a, f, topo, g, k); };
    const roda = (u: number, v: number, r: number) => { const [m, q] = em(u, v); solidos.por(m, q, r); };
    const moradia = (u: number, l: number, f: number, a: number, telha: number[]) => {
      roda(u, 0, Math.max(l, f) * 0.54);
      no(u, 0, -0.25, l, a + 0.25, f, PAREDES[Math.floor(s() * 4)]); no(u, 0, a, l * 1.2, a * (a > 0.5 ? 0.5 : 0.72), f * 1.22, telha, 0.16);
      no(u - l * 0.2, f / 2, -0.06, 0.12, 0.3, 0.02, MADEIRA); no(u + l * 0.2, f / 2, 0.15, 0.11, 0.12, 0.02, VIDRO, 1, 2);
      if (a > 0.5) for (const w of [-0.2, 0.2]) no(u + l * w, f / 2, 0.42, 0.11, 0.12, 0.02, VIDRO, 1, 2);
      for (const w of [-0.5, 0.5]) no(u + l * w, 0, 0.15, 0.02, 0.12, 0.11, VIDRO, 1, 2);
      no(u + l * 0.28, -f * 0.18, a + 0.05, 0.07, a > 0.5 ? 0.36 : 0.26, 0.07, PEDRA);
    };
    if (o.tipo === "casa" || o.tipo === "sobrado") moradia(0, 0.46 + s() * 0.16, 0.44 + s() * 0.1, o.tipo === "casa" ? 0.36 : 0.6, TELHAS[Math.floor(s() * 5)]);
    else if (o.tipo === "templo") {
      moradia(-0.35, 0.95, 0.62, 0.62, TELHAS[1]);
      roda(0.42, 0, 0.2); no(0.42, 0, -0.25, 0.32, 1.4, 0.32, PEDRA, 0.94); no(0.42, 0, 1.15, 0.26, 0.16, 0.26, LUZ, 1, 2); no(0.42, 0, 1.31, 0.42, 0.5, 0.42, TELHAS[1], 0);
    } else if (o.tipo === "torre") { roda(0, 0, 0.25); no(0, 0, -0.4, 0.44, 1.5, 0.44, PEDRA, 0.9); no(0, 0, 1.1, 0.5, 0.1, 0.5, ESCURA); for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) no(u * 0.2, v * 0.2, 0.7, 0.07, 0.15, 0.07, VIDRO, 1, 2); no(0, 0, 1.2, 0.54, 0.46, 0.54, TELHAS[1], 0); }
    else if (o.tipo === "torreao") {
      roda(0, 0, 0.72); no(0, 0, -0.4, 1.3, 1.6, 1.05, PEDRA, 0.95); no(0, 0, 1.2, 1.34, 0.1, 1.1, ESCURA);
      for (let i = -3; i <= 3; i++) for (const v of [-0.52, 0.52]) no(i * 0.2, v, 1.3, 0.1, 0.1, 0.06, PEDRA);
      for (const [u, v] of [[-0.62, -0.5], [0.62, -0.5], [-0.62, 0.5], [0.62, 0.5]]) { roda(u, v, 0.2); no(u, v, -0.4, 0.34, 2.05, 0.34, PEDRA, 0.92); no(u, v, 1.65, 0.44, 0.5, 0.44, TELHAS[1], 0); no(u, v, 1.3, 0.35, 0.12, 0.1, VIDRO, 1, 2); }
      no(0, 0.53, -0.05, 0.26, 0.42, 0.03, MADEIRA); for (const u of [-0.32, 0, 0.32]) no(u, 0.5, 0.72, 0.1, 0.2, 0.06, VIDRO, 1, 2);
    } else if (o.tipo === "farol") { roda(0, 0, 0.26); no(0, 0, -0.3, 0.5, 1.1, 0.5, PAREDES[0], 0.86); no(0, 0, 0.8, 0.42, 0.3, 0.42, TELHAS[3], 0.94); no(0, 0, 1.1, 0.39, 0.42, 0.39, PAREDES[0], 0.9); no(0, 0, 1.52, 0.44, 0.04, 0.44, MADEIRA); no(0, 0, 1.56, 0.26, 0.22, 0.26, LUZ, 1, 2); no(0, 0, 1.78, 0.4, 0.24, 0.4, TELHAS[3], 0); no(0, 0.24, -0.05, 0.13, 0.3, 0.06, MADEIRA); }
    else if (o.tipo === "fonte") { roda(0, 0, 0.2); no(0, 0, -0.05, 0.36, 0.15, 0.36, PEDRA, 0.96); no(0, 0, 0.09, 0.27, 0.02, 0.27, AGUA); no(0, 0, 0.05, 0.07, 0.3, 0.07, PEDRA, 0.7); no(0, 0, 0.33, 0.16, 0.04, 0.16, PEDRA, 0.6); }
    else if (o.tipo === "barraca") { roda(0, 0, 0.18); for (const [u, v] of [[-0.15, -0.1], [0.15, -0.1], [-0.15, 0.1], [0.15, 0.1]]) no(u, v, -0.04, 0.018, 0.34, 0.018, MADEIRA); no(0, 0, 0.3, 0.4, 0.09, 0.3, TELHAS[Math.floor(s() * 5)], 0.55); no(0, 0, -0.04, 0.3, 0.14, 0.14, MADEIRA); no(0, 0, 0.1, 0.26, 0.04, 0.1, s() > 0.5 ? TRIGO : HORTA, 0.8); }
    else if (o.tipo === "lampiao") { roda(0, 0, 0.03); no(0, 0, -0.05, 0.025, 0.45, 0.025, MADEIRA); no(0, 0, 0.4, 0.07, 0.09, 0.07, LUZ, 1, 2); no(0, 0, 0.49, 0.1, 0.05, 0.1, MADEIRA, 0); }
    else if (o.tipo === "horta" || o.tipo === "trigo") for (let i = -4; i < 4; i++) for (let j = -3; j < 4; j++) { const [a, b] = em((i + 0.5) * 0.17, j * 0.17); if (chao(a, b) > 0.02 && solidos.livre(a, b, 0.05)) peca(a, -0.02, b, 0.09, 0.07 + s() * 0.05, 0.13, 0.8, g, o.tipo === "horta" ? HORTA : TRIGO); }
    else if (o.tipo === "muro") { for (let i = -2; i <= 2; i++) { roda(i * 0.24, 0, 0.13); const [a, b] = em(i * 0.2, 0); peca(a, -0.2, b, 0.21, 0.82, 0.17, 1, g, PEDRA); if (i % 2 === 0) peca(a, 0.62, b, 0.13, 0.1, 0.18, 1, g, PEDRA); } }
    else if (o.tipo === "portao") { for (const u of [-0.46, 0.46]) { roda(u, 0, 0.17); no(u, 0, -0.25, 0.3, 1.2, 0.34, PEDRA, 0.96); no(u, 0, 0.95, 0.38, 0.3, 0.42, TELHAS[1], 0); } no(0, 0, 0.62, 0.66, 0.22, 0.2, PEDRA); no(-0.29, 0.2, -0.03, 0.05, 0.62, 0.3, MADEIRA); no(0.29, 0.2, -0.03, 0.05, 0.62, 0.3, MADEIRA); no(0, 0.11, 0.66, 0.08, 0.1, 0.03, LUZ, 1, 2); }
    else if (o.tipo === "ponte") {
      const alto = (u: number) => 0.34 - (u / 0.17) ** 2 * 0.0022;
      solidos.piso(x, z, g, 1.62, 0.2, alto);
      for (let i = -9; i <= 9; i++) { const u = i * 0.17; for (const v of [-0.14, 0, 0.14]) nivel(u, v, alto(u) - 0.04, 0.18, 0.04, 0.15, CLARA); if (i % 2) for (const v of [-0.23, 0.23]) { nivel(u, v, alto(u) - 0.02, 0.03, 0.24, 0.03, MADEIRA); nivel(u, v, alto(u) + 0.16, 0.36, 0.03, 0.025, MADEIRA); } }
    } else if (o.tipo === "pier") { solidos.piso(x, z, g, 1.15, 0.2, () => 0.2); for (let i = -6; i <= 6; i++) { nivel(i * 0.17, 0, 0.16, 0.15, 0.04, 0.42, CLARA); if (i % 3 === 0) for (const v of [-0.2, 0.2]) nivel(i * 0.17, v, -0.5, 0.05, 0.8, 0.05, MADEIRA); } nivel(1, 0.17, 0.2, 0.025, 0.4, 0.025, MADEIRA); { const [a, b] = em(1, 0.17); peca(a, 0.6 - chao(a, b), b, 0.07, 0.09, 0.07, 1, g, LUZ, 2); } }
    else if (o.tipo === "barco") { const y = Math.max(-0.05, base - 0.02); nivel(0, 0, y, 0.52, 0.13, 0.22, MADEIRA, 1.25); nivel(0, 0, y + 0.1, 0.5, 0.02, 0.2, CLARA, 1.1); if (s() > 0.35) { nivel(0.03, 0, y + 0.1, 0.025, 0.62, 0.025, MADEIRA); nivel(-0.06, 0, y + 0.22, 0.24, 0.44, 0.015, s() > 0.5 ? VELA : TELHAS[Math.floor(s() * 4)], 0.25); } }
    else if (o.tipo === "pedra") { roda(0, 0, 0.1); no(0, 0, -0.1, 0.18, 0.5 + s() * 0.35, 0.12, s() > 0.5 ? PEDRA : ESCURA, 0.75); }
    else if (o.tipo === "fogueira") { roda(0, 0, 0.12); for (let i = 0; i < 6; i++) no(Math.cos(i * 1.047) * 0.11, Math.sin(i * 1.047) * 0.11, -0.02, 0.05, 0.06, 0.05, ESCURA, 0.7); no(0, 0, 0, 0.14, 0.04, 0.04, MADEIRA); no(0, 0, 0.03, 0.1, 0.2, 0.1, BRASA, 0, 2); no(0, 0, 0.03, 0.06, 0.13, 0.06, LUZ, 0, 2, 0.8); }
  }
  for (let k = 0; k < N * N; k++) {
    if (t.tinta[k] !== FLORESTA || t.altura[k] <= MAR + 1) continue;
    const s = (qual: number) => fixo(k, qual, 23);
    if (s(0) > 0.2) continue;
    const x = paraMundo((k % N) + (s(1) - 0.5) * 1.6), z = paraMundo(Math.floor(k / N) + (s(2) - 0.5) * 1.6), a = 0.7 + s(3) * 0.65, g = s(4) * 3;
    if (Math.max(Math.abs(x), Math.abs(z)) > 9.7 || !solidos.livre(x, z, 0.13) || !solidos.livre(x + 0.2, z, 0.1) || !solidos.livre(x - 0.2, z, 0.1)) continue;
    solidos.por(x, z, 0.05);
    peca(x, -0.04, z, 0.055, 0.24, 0.055, 1, g, MADEIRA); peca(x, 0.16, z, a * 0.5, a * 0.6, a * 0.5, 0.15, g, VERDES[Math.floor(s(5) * 3)]); peca(x, 0.16 + a * 0.34, z, a * 0.38, a * 0.6, a * 0.38, 0, g + 0.4, VERDES[Math.floor(s(6) * 3)]);
  }
  return { pecas: p.slice(0, n), solidos };
}

export function acharVaga(t: Terreno, porte: number, semente: number): P {
  const sorte = sorteio(semente);
  let melhor: P = [0, 0], nota = -Infinity;
  for (let n = 0; n < 900; n++) {
    const r = Math.sqrt(sorte()) * 7.4, a = sorte() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, k = Math.round(paraGrade(z)) * N + Math.round(paraGrade(x)), h = alturaEm(t, x, z);
    if (h < 0.05 || (t.obras ?? []).some((o) => Math.hypot(o.x - x, o.z - z) < PORTE[o.tipo] + porte)) continue;
    const valor = -r * 0.35 - (t.tinta[k] === ESTRADA ? 1.2 : t.tinta[k] === FLORESTA ? 4 : 0) - (Math.abs(alturaEm(t, x + 0.3, z) - h) + Math.abs(alturaEm(t, x, z + 0.3) - h)) * 8;
    if (valor > nota) { nota = valor; melhor = [x, z]; }
  }
  return melhor;
}

export function virarParaRua(t: Terreno, x: number, z: number, reserva: number): number {
  let melhor = 1.6, giro = reserva;
  for (let k = 0; k < N * N; k++) {
    if (t.tinta[k] !== ESTRADA) continue;
    const dx = paraMundo(k % N) - x, dz = paraMundo(Math.floor(k / N)) - z, d = Math.hypot(dx, dz);
    if (d < melhor) { melhor = d; giro = Math.atan2(-dx, dz); }
  }
  return giro;
}
