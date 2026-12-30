export const N = 129;
export const LADO = 20;
export const MAR = 96;
export const ESCALA = 5;
export const FLORESTA = 1, ESTRADA = 2, RIO = 3;

export const OBRAS = ["casa", "sobrado", "templo", "torre", "torreao", "farol", "fonte", "barraca", "lampiao", "horta", "trigo", "muro", "portao", "ponte", "pier", "barco", "pedra", "fogueira"] as const;
export type TipoDeObra = (typeof OBRAS)[number];
export type Obra = { tipo: TipoDeObra; x: number; z: number; giro: number; semente: number };
export type Terreno = { altura: Uint8Array; tinta: Uint8Array; obras?: Obra[] };
export const LIMITE_DE_OBRAS = 700;
export const copiarTerreno = (t: Terreno): Terreno => ({ altura: t.altura.slice(), tinta: t.tinta.slice(), ...(t.obras ? { obras: t.obras.map((o) => ({ ...o })) } : {}) });
export const mesmoTerreno = (a: Terreno, b: Terreno) => a.altura.every((v, i) => v === b.altura[i]) && a.tinta.every((v, i) => v === b.tinta[i]) && JSON.stringify(a.obras) === JSON.stringify(b.obras);
export type Pincel = "erguer" | "afundar" | "montanha" | "alisar" | "floresta" | "estrada" | "rio" | "limpar";
export type Modelo = "ilha" | "arquipelago" | "litoral" | "continente" | "vale" | "mar";
export const MODELOS: [Modelo, string][] = [["ilha", "Ilha"], ["arquipelago", "Arquipélago"], ["litoral", "Litoral"], ["continente", "Continente"], ["vale", "Vale"], ["mar", "Só o mar"]];

export const paraMundo = (i: number) => (i / (N - 1)) * LADO - LADO / 2;
export const paraGrade = (x: number) => ((x + LADO / 2) / LADO) * (N - 1);
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

export function sorteio(semente: number) {
  let s = semente >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const fixo = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function ruido(x: number, y: number, s: number) {
  const a = Math.floor(x), b = Math.floor(y), u = suave(0, 1, x - a), v = suave(0, 1, y - b);
  return (fixo(a, b, s) * (1 - u) + fixo(a + 1, b, s) * u) * (1 - v) + (fixo(a, b + 1, s) * (1 - u) + fixo(a + 1, b + 1, s) * u) * v;
}
function nuvem(x: number, y: number, s: number) {
  let soma = 0, peso = 0.5;
  for (let o = 0; o < 5; o++) { soma += ruido(x, y, s + o) * peso; x *= 2.03; y *= 2.03; peso *= 0.5; }
  return soma;
}
const beirada = (i: number, j: number) => Math.min(i, j, N - 1 - i, N - 1 - j);
const teto = (i: number, j: number) => 62 + Math.min(1, beirada(i, j) / 9) * 193;

export function gerar(modelo: Modelo, semente: number): Terreno {
  const altura = new Uint8Array(N * N), tinta = new Uint8Array(N * N);
  if (modelo === "mar") return { altura: altura.fill(58), tinta };
  const giro = sorteio(semente)() * 6.28, c = Math.cos(giro), s = Math.sin(giro);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * 2 - 1, y = (j / (N - 1)) * 2 - 1, u = x * c + y * s, d = Math.hypot(x, y);
    const n = nuvem(x * 2.2 + 9, y * 2.2 + 9, semente) - 0.48, crista = 1 - Math.abs(nuvem(x * 1.9 + 30, y * 1.9 + 30, semente + 7) * 2 - 0.97) * 3.2;
    let terra = 0;
    if (modelo === "ilha") terra = 0.52 - d * 0.86 + n * 1.25;
    if (modelo === "arquipelago") terra = nuvem(x * 4.2 + 5, y * 4.2 + 5, semente) * 2.6 - 1.32 - d * 0.22;
    if (modelo === "litoral") terra = 0.1 + u * 0.72 + n * 1.15 - Math.max(0, d - 0.86) * 1.2;
    if (modelo === "continente") terra = 0.5 - d ** 3 * 0.75 + n * 1.3;
    if (modelo === "vale") terra = 0.46 - d ** 4 * 0.8 + n * 0.5;
    const alto = suave(0.18, 0.62, terra), anel = modelo === "vale" ? suave(0.42, 0.6, d) * (1 - suave(0.72, 0.9, d)) * (0.75 + n) : 0;
    const dentro = suave(1, 17, beirada(i, j) + (nuvem(i / 11, j / 11, semente + 90) - 0.5) * 14);
    const bruta = MAR + terra * (terra > 0 ? 36 : 105) + Math.max(0, crista) * alto * (modelo === "arquipelago" ? 40 : 105) + anel * 125;
    altura[j * N + i] = byte(Math.min(teto(i, j), 56 + (Math.max(56, bruta) - 56) * dentro));
  }
  const crua = altura.slice();
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = j * N + i, perto = 1 - suave(6, 26, Math.abs(crua[k] - MAR));
    if (perto) altura[k] = byte(crua[k] + ((crua[k - 1] + crua[k + 1] + crua[k - N] + crua[k + N]) / 4 - crua[k]) * perto * 0.8);
  }
  const matas = semente + 40;
  for (let k = 0; k < N * N; k++) {
    const h = altura[k], i = k % N, j = (k / N) | 0;
    if (h > MAR + 6 && h < MAR + 62 && nuvem(i / 15, j / 15, matas) > 0.51 && fixo(i, j, matas) > 0.12) tinta[k] = FLORESTA;
  }
  const sorte = sorteio(semente + 3);
  const altos = Array.from({ length: 900 }, () => [2 + Math.floor(sorte() * (N - 4)), 2 + Math.floor(sorte() * (N - 4))]).filter(([i, j]) => altura[j * N + i] > MAR + 42);
  for (const [a, b] of altos.slice(0, modelo === "arquipelago" ? 0 : 4)) {
    let i = a, j = b;
    const passou = new Set<number>();
    for (let passo = 0; passo < 220; passo++) {
      const k = j * N + i;
      if (altura[k] <= MAR || passou.has(k)) break;
      passou.add(k);
      let melhor = -1, menor = Infinity;
      for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) { const q = (j + v) * N + i + w; if ((v || w) && !passou.has(q) && altura[q] < menor) { menor = altura[q]; melhor = q; } }
      if (melhor < 0) break;
      const canto = j * N + (melhor % N);
      if (melhor % N !== i && ((melhor / N) | 0) !== j) { passou.add(canto); altura[canto] = Math.min(altura[canto], altura[k]); }
      if (menor >= altura[k]) altura[melhor] = Math.max(MAR - 2, altura[k] - 1);
      i = melhor % N; j = (melhor / N) | 0;
      if (beirada(i, j) < 2) break;
    }
    if (passou.size > 12) for (const k of passou) { tinta[k] = RIO; }
  }
  return { altura, tinta };
}

export function alturaEm(t: Terreno, x: number, z: number): number {
  const gx = Math.min(N - 1.001, Math.max(0, paraGrade(x))), gz = Math.min(N - 1.001, Math.max(0, paraGrade(z))), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, a = t.altura, k = j * N + i;
  return (((a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + N] * (1 - u) + a[k + N + 1] * u) * v - MAR) / 255) * ESCALA;
}

export function pincelar(t: Terreno, pincel: Pincel, x: number, z: number, raio: number): { relevo: boolean; tinta: boolean } {
  const gx = paraGrade(x), gz = paraGrade(z), r = (raio / LADO) * (N - 1), antes = pincel === "alisar" ? t.altura.slice() : t.altura;
  const mudou = { relevo: false, tinta: false };
  for (let j = Math.max(1, Math.floor(gz - r)); j <= Math.min(N - 2, gz + r); j++) for (let i = Math.max(1, Math.floor(gx - r)); i <= Math.min(N - 2, gx + r); i++) {
    const d = Math.hypot(i - gx, j - gz) / r;
    if (d >= 1) continue;
    const k = j * N + i, w = (1 - d * d) ** 2, h = t.altura[k];
    let novo = h, cor = t.tinta[k];
    if (pincel === "erguer") novo = h + Math.max(w * 3.4, w > 0.12 ? 1 : 0);
    else if (pincel === "afundar") novo = h - Math.max(w * 3.8, w > 0.12 ? 1 : 0);
    else if (pincel === "montanha") novo = h + w * w * (3 + ruido(i / 3.4, j / 3.4, 5) * 7);
    else if (pincel === "alisar") novo = h + ((antes[k - 1] + antes[k + 1] + antes[k - N] + antes[k + N] + antes[k - N - 1] + antes[k + N + 1]) / 6 - h) * w * 0.8;
    else if (pincel === "limpar") cor = 0;
    else if (h > MAR && d < 0.92) cor = pincel === "floresta" ? (fixo(i, j, 3) > 0.14 ? FLORESTA : cor) : pincel === "estrada" ? ESTRADA : RIO;
    novo = byte(Math.min(novo, Math.max(h, teto(i, j))));
    if (novo <= MAR) cor = 0;
    if (novo !== h) { t.altura[k] = novo; mudou.relevo = true; }
    if (cor !== t.tinta[k]) { t.tinta[k] = cor; mudou.tinta = true; }
  }
  return mudou;
}

const paraTexto = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const deTexto = (s: unknown) => { const b = Uint8Array.from(atob(String(s)), (c) => c.charCodeAt(0)); if (b.length !== N * N) throw new Error("mapa"); return b; };
export const guardarTerreno = (t: Terreno) => JSON.stringify({ v: 1, a: paraTexto(t.altura), t: paraTexto(t.tinta), ...(t.obras ? { o: t.obras.map((o) => [OBRAS.indexOf(o.tipo), casas(o.x), casas(o.z), casas(o.giro), o.semente]) } : {}) });
const casas = (v: number) => Math.round(v * 100) / 100;
function abrirObras(lista: unknown): Obra[] {
  if (!Array.isArray(lista) || lista.length > LIMITE_DE_OBRAS) throw new Error("obras");
  return lista.map((l) => {
    if (!Array.isArray(l) || l.length !== 5 || !l.every(Number.isFinite) || !OBRAS[l[0]] || Math.abs(l[1]) > LADO / 2 || Math.abs(l[2]) > LADO / 2) throw new Error("obra");
    return { tipo: OBRAS[l[0]], x: l[1], z: l[2], giro: l[3], semente: l[4] };
  });
}
export function abrirTerreno(texto: string): Terreno | null {
  if (!texto) return null;
  try { const d = JSON.parse(texto); return { altura: deTexto(d.a), tinta: deTexto(d.t), ...(d.o === undefined ? {} : { obras: abrirObras(d.o) }) }; } catch { return null; }
}

export function acharChao(t: Terreno, ocupados: [number, number][], perto?: [number, number], semente = 1): [number, number] {
  const sorte = sorteio(semente);
  let melhor: [number, number] = perto ?? [0, 0], nota = -Infinity;
  for (let n = 0; n < 700; n++) {
    const x = perto ? perto[0] + (sorte() - 0.5) * 7 : (sorte() - 0.5) * LADO * 0.84, z = perto ? perto[1] + (sorte() - 0.5) * 7 : (sorte() - 0.5) * LADO * 0.84;
    if (Math.abs(x) > LADO * 0.45 || Math.abs(z) > LADO * 0.45) continue;
    const h = alturaEm(t, x, z), plano = Math.abs(alturaEm(t, x + 0.4, z) - h) + Math.abs(alturaEm(t, x, z + 0.4) - h), longe = Math.min(4, ...ocupados.map(([a, b]) => Math.hypot(a - x, b - z)));
    const valor = (h > 0.08 ? 10 : 0) - (h > 1.3 ? 3 : 0) - plano * 5 + longe * 1.6 - (perto ? Math.hypot(x - perto[0], z - perto[1]) * 0.7 : 0);
    if (valor > nota) { nota = valor; melhor = [x, z]; }
  }
  return melhor;
}
