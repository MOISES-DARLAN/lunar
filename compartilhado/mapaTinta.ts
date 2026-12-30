import { ESTRADA, FLORESTA, MAR, N, RIO, fixo, paraGrade } from "./terreno.ts";
import type { Terreno } from "./terreno.ts";

type Ponto = [number, number];
export type LugarNoPapel = { nome: string; x: number; z: number; tipo: string };
const TINTA = "#1d2b2e";
const f = (v: number) => v.toFixed(1);
const linha = (p: Ponto[], fecha = false) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}${fecha ? "Z" : ""}`;

function contornos(t: Terreno, nivel: number): Ponto[][] {
  const fora = nivel < MAR ? 5 : 0, h = (i: number, j: number) => t.altura[j * N + i] - nivel - 0.5 - Math.max(0, 9 + fixo(i >> 3, j >> 3, 6) * 5 - Math.min(i, j, N - 1 - i, N - 1 - j)) * fora, seguinte = new Map<number, [number, Ponto]>();
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const v = [h(i, j), h(i + 1, j), h(i + 1, j + 1), h(i, j + 1)], q: Ponto[] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    const lados = [(j * N + i) * 2, (j * N + i + 1) * 2 + 1, ((j + 1) * N + i) * 2, (j * N + i) * 2 + 1], entra: [number, Ponto][] = [], sai: [number, Ponto][] = [];
    for (let k = 0; k < 4; k++) {
      const a = v[k], b = v[(k + 1) % 4];
      if (a > 0 === b > 0) continue;
      const s = a / (a - b), c: Ponto = [q[k][0] + (q[(k + 1) % 4][0] - q[k][0]) * s, q[k][1] + (q[(k + 1) % 4][1] - q[k][1]) * s];
      (a > 0 ? sai : entra).push([lados[k], c]);
    }
    sai.forEach(([onde, c], k) => seguinte.set(onde, [entra[k][0], c]));
  }
  const voltas: Ponto[][] = [];
  while (seguinte.size) {
    const volta: Ponto[] = [];
    let k = seguinte.keys().next().value as number;
    while (seguinte.has(k)) { const [prox, p] = seguinte.get(k)!; seguinte.delete(k); volta.push(p); k = prox; }
    if (volta.length > 9) voltas.push(volta);
  }
  return voltas;
}
function macia(p: Ponto[]): Ponto[] {
  let r = p.filter((_, i) => i % 2 === 0);
  for (let vez = 0; vez < 2; vez++) r = r.flatMap((a, i) => { const b = r[(i + 1) % r.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]] as Ponto[]; });
  return r;
}
function trilhos(t: Terreno, tinta: number): Ponto[][] {
  const tem = (i: number, j: number) => i >= 0 && j >= 0 && i < N && j < N && t.tinta[j * N + i] === tinta, visto = new Set<number>(), saida: Ponto[][] = [];
  const miolo = (i: number, j: number) => { let x = 0, y = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (tem(i + a, j + b)) { x += i + a; y += j + b; n++; } return [x / n, y / n] as Ponto; };
  for (let k = 0; k < N * N; k++) {
    if (t.tinta[k] !== tinta || visto.has(k)) continue;
    let i = k % N, j = (k / N) | 0;
    const p: Ponto[] = [];
    for (;;) {
      visto.add(j * N + i);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (tem(i + a, j + b) && Math.abs(a) + Math.abs(b) < 2) visto.add((j + b) * N + i + a);
      p.push(miolo(i, j));
      let achou = false;
      for (let r = 1; r <= 2 && !achou; r++) for (let b = -r; b <= r && !achou; b++) for (let a = -r; a <= r && !achou; a++) if (tem(i + a, j + b) && !visto.has((j + b) * N + i + a)) { i += a; j += b; achou = true; }
      if (!achou) break;
    }
    if (p.length > 5) saida.push(p);
  }
  return saida;
}

const encurta = (s: string, limite: number) => (s.length > limite ? `${s.slice(0, limite - 1).trimEnd()}…` : s);
function emLinhas(titulo: string): string[] {
  if (titulo.length <= 26) return [titulo];
  const linhas = [""];
  for (const palavra of titulo.split(/\s+/)) {
    const junta = `${linhas[linhas.length - 1]} ${palavra}`.trim();
    if (junta.length <= 30 || !linhas[linhas.length - 1]) linhas[linhas.length - 1] = junta;
    else linhas.push(palavra);
  }
  return linhas.length > 3 ? [...linhas.slice(0, 2), encurta(`${linhas[2]} …`, 30)].map((l) => encurta(l, 30)) : linhas.map((l) => encurta(l, 30));
}

export function mapaTinta(t: Terreno, lugares: LugarNoPapel[], titulo: string): string {
  const L = 340, A = 510, M = 26, lado = L - M * 2, topo = 92, e = lado / (N - 1), px = (i: number) => M + i * e, py = (j: number) => topo + j * e;
  const papel = (p: Ponto[]): Ponto[] => p.map(([i, j]) => [px(i), py(j)]);
  const partes: string[] = [], ocupado: [number, number, number, number][] = [];
  const costa = contornos(t, MAR).map((c) => papel(macia(c)));
  for (const [nivel, forca] of [[MAR - 22, 0.35], [MAR - 13, 0.45], [MAR - 6, 0.6]]) for (const c of contornos(t, nivel)) partes.push(`<path d="${linha(papel(macia(c)), true)}" fill="none" stroke="${TINTA}" stroke-width="${forca}" stroke-opacity="${forca}"/>`);
  if (costa.length) partes.push(`<path d="${costa.map((c) => linha(c, true)).join("")}" fill="#fff" fill-rule="evenodd" stroke="${TINTA}" stroke-width="1.5" stroke-linejoin="round"/>`);
  for (const r of trilhos(t, RIO)) partes.push(`<path d="${linha(papel(r))}" fill="none" stroke="${TINTA}" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const r of trilhos(t, ESTRADA)) partes.push(`<path d="${linha(papel(r))}" fill="none" stroke="${TINTA}" stroke-width="1" stroke-dasharray="3 2.4"/>`);
  const longe = (x: number, y: number, r: number) => lugares.every((l) => Math.hypot(px(paraGrade(l.x)) - x, py(paraGrade(l.z)) - y) > r);
  const desenhos: [number, string][] = [];
  const picos: [number, number, number][] = [];
  for (let j = 3; j < N - 3; j++) for (let i = 3; i < N - 3; i++) { const h = t.altura[j * N + i] - MAR; if (h > 40) picos.push([h + fixo(i, j, 4) * 9, i, j]); }
  const postos: Ponto[] = [];
  for (const [h, i, j] of picos.sort((a, b) => b[0] - a[0])) {
    const x = px(i), y = py(j), alto = 7 + Math.min(12, (h - 40) * 0.13);
    if (postos.some(([a, b]) => Math.abs(a - x) < alto * 1.3 && Math.abs(b - y) < alto * 0.7) || !longe(x, y, 11)) continue;
    postos.push([x, y]);
    const w = alto * 0.82, torto = (fixo(i, j, 8) - 0.5) * w * 0.5, cx = x + torto;
    desenhos.push([y, `<path d="M${f(x - w)} ${f(y)}Q${f(x - w * 0.45)} ${f(y - alto * 0.5)} ${f(cx)} ${f(y - alto)}Q${f(x + w * 0.4)} ${f(y - alto * 0.55)} ${f(x + w)} ${f(y)}" fill="#fff" stroke="${TINTA}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"/><path d="${[0.2, 0.4, 0.6, 0.8].map((s) => `M${f(cx + w * s * 0.62)} ${f(y - alto * (1 - s * 0.94))}L${f(cx + w * (s * 0.62 - 0.16))} ${f(y - alto * Math.max(0.04, 0.72 - s * 0.8))}`).join("")}" fill="none" stroke="${TINTA}" stroke-width="0.6" stroke-linecap="round"/>`]);
  }
  for (let j = 2; j < N - 2; j += 3) for (let i = 2; i < N - 2; i += 3) {
    const a = i + Math.round((fixo(i, j, 1) - 0.5) * 2), b = j + Math.round((fixo(i, j, 2) - 0.5) * 2);
    if (t.tinta[b * N + a] !== FLORESTA) continue;
    const x = px(a), y = py(b), h = 5.4 + fixo(i, j, 3) * 1.8;
    if (!longe(x, y, 10) || postos.some(([u, v]) => Math.abs(u - x) < 8 && v - y < 14 && v - y > -3)) continue;
    desenhos.push([y, `<path d="M${f(x)} ${f(y)}V${f(y - 2)}M${f(x - 2.1)} ${f(y - 1.8)}L${f(x)} ${f(y - h)}L${f(x + 2.1)} ${f(y - 1.8)}Z" fill="#fff" stroke="${TINTA}" stroke-width="0.7" stroke-linejoin="round" stroke-linecap="round"/>`]);
  }
  const casa = (x: number, y: number, k = 1) => `<path d="M${f(x - 3 * k)} ${f(y)}V${f(y - 3.2 * k)}L${f(x)} ${f(y - 6 * k)}L${f(x + 3 * k)} ${f(y - 3.2 * k)}V${f(y)}Z" fill="#fff" stroke="${TINTA}" stroke-width="0.9" stroke-linejoin="round"/>`;
  const torre = (x: number, y: number, a: number, w = 2) => `<path d="M${f(x - w)} ${f(y)}V${f(y - a)}H${f(x + w)}V${f(y)}ZM${f(x - w - 0.8)} ${f(y - a)}L${f(x)} ${f(y - a - 4)}L${f(x + w + 0.8)} ${f(y - a)}Z" fill="#fff" stroke="${TINTA}" stroke-width="0.9" stroke-linejoin="round"/>`;
  const marcas: Record<string, (x: number, y: number) => string> = {
    casa: (x, y) => casa(x, y, 1.1), vila: (x, y) => casa(x - 5, y - 1) + casa(x + 5, y - 1.5) + casa(x, y + 2, 1.15),
    cidade: (x, y) => casa(x - 8, y) + torre(x - 3, y - 1, 9) + casa(x + 8, y) + torre(x + 4, y - 2, 6) + casa(x, y + 2, 1.2),
    castelo: (x, y) => torre(x, y - 2, 9, 3) + torre(x - 6, y, 6) + torre(x + 6, y, 6), farol: (x, y) => torre(x, y, 10, 1.9) + `<path d="M${f(x + 5)} ${f(y - 12)}L${f(x + 11)} ${f(y - 14)}M${f(x + 5)} ${f(y - 10.500)}H${f(x + 12)}M${f(x + 5)} ${f(y - 9)}L${f(x + 11)} ${f(y - 7)}" stroke="${TINTA}" stroke-width="0.7" stroke-linecap="round"/>`,
    ruinas: (x, y) => `<path d="M${f(x - 5)} ${f(y)}V${f(y - 6)}M${f(x - 1)} ${f(y)}V${f(y - 3)}M${f(x + 3)} ${f(y)}V${f(y - 7)}M${f(x + 6)} ${f(y)}V${f(y - 4)}" stroke="${TINTA}" stroke-width="1.8"/>`,
  };
  for (const l of lugares) { const x = px(paraGrade(l.x)), y = py(paraGrade(l.z)); if (marcas[l.tipo]) desenhos.push([y + 1, marcas[l.tipo](x, y)]); }
  partes.push(...desenhos.sort((a, b) => a[0] - b[0]).map(([, d]) => d));
  const limpo = (s: string) => s.replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, " ").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const letra = (s: string, x: number, y: number, tam: number, extra = "") => [`stroke="#fff" stroke-width="${f(tam * 0.32)}" stroke-linejoin="round" fill="#fff"`, `fill="${TINTA}"`].map((c) => `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" font-family="Alegreya" font-size="${tam}" ${extra} ${c}>${limpo(s)}</text>`).join("");
  for (const l of lugares.filter((x) => x.nome.trim()).map((x) => ({ ...x, nome: encurta(x.nome.trim(), 30) })).sort((a, b) => Number(b.tipo === "nome") - Number(a.tipo === "nome"))) {
    const grande = l.tipo === "nome", tam = grande ? 13 : 10.5, w = l.nome.length * tam * 0.25 + 2, x0 = px(paraGrade(l.x)), y0 = py(paraGrade(l.z));
    const x = Math.min(L - M - w, Math.max(M + w, x0));
    const y = [grande ? y0 : y0 + 12, y0 - 18, y0 + 22, y0 - 28, y0 + 32].find((c) => ocupado.every(([a, b, r, s]) => Math.abs(a - x) > r + w || Math.abs(b - c) > (s + tam) / 2)) ?? y0 + 12;
    ocupado.push([x, y, w, tam]);
    partes.push(letra(l.nome, x, y, tam, grande ? 'font-style="italic"' : ""));
  }
  const cx = L / 2, cy = topo + lado + 66, r = 25;
  const ponta = (g: number, a: number, w: number) => { const s = Math.sin(g), c = -Math.cos(g), p = (u: number, v: number) => `${f(cx + s * u - c * v)} ${f(cy + c * u + s * v)}`; return `<path d="M${p(0, 0)}L${p(w, w)}L${p(a, 0)}Z" fill="${TINTA}" stroke="${TINTA}" stroke-width="0.6"/><path d="M${p(0, 0)}L${p(w, -w)}L${p(a, 0)}Z" fill="#fff" stroke="${TINTA}" stroke-width="0.6"/>`; };
  const rosa = `<circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="${TINTA}" stroke-width="0.7"/>${[1, 3, 5, 7].map((k) => ponta((k * Math.PI) / 4, r * 0.6, 3)).join("")}${[0, 2, 4, 6].map((k) => ponta((k * Math.PI) / 4, r, 4)).join("")}<text x="${cx}" y="${cy - r - 5}" text-anchor="middle" font-family="Alegreya" font-size="11" fill="${TINTA}">N</text>`;
  const linhas = emLinhas(titulo.trim() || "Mapa"), tam = Math.min(30, 560 / Math.max(12, ...linhas.map((l) => l.length)));
  const moldura = `<rect x="8" y="8" width="${L - 16}" height="${A - 16}" fill="none" stroke="${TINTA}" stroke-width="1.4"/><rect x="12" y="12" width="${L - 24}" height="${A - 24}" fill="none" stroke="${TINTA}" stroke-width="0.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${A}" width="${L}" height="${A}"><rect width="${L}" height="${A}" fill="#fff"/>${moldura}${linhas.map((l, i) => `<text x="${cx}" y="${f(62 - (linhas.length - 1) * tam * 0.55 + i * tam * 1.1)}" text-anchor="middle" font-family="Alegreya" font-weight="bold" font-size="${f(tam)}" fill="${TINTA}">${limpo(l)}</text>`).join("")}${partes.join("")}${rosa}</svg>`;
}
