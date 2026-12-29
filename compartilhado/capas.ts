export const CORES = {
  lilas: { nome: "Lilás", fundo: "#DDD5F2", texto: "#2B2150", luz: "#3A2D63", perto: "#B9ABE0", chao: "#8570BF" },
  lua: { nome: "Amarelo", fundo: "#F7D154", texto: "#14282B", luz: "#123F47", perto: "#E2B22B", chao: "#B98A12" },
  petroleo: { nome: "Petróleo", fundo: "#1C525B", texto: "#FFFFFF", luz: "#F7D154", perto: "#123F47", chao: "#0A272D" },
  nevoa: { nome: "Névoa", fundo: "#DCEBEA", texto: "#123F47", luz: "#2C6B75", perto: "#A5C9C6", chao: "#5F9698" },
  amora: { nome: "Amora", fundo: "#5B2A55", texto: "#FFFFFF", luz: "#F3B9C8", perto: "#431C3F", chao: "#2C1029" },
} as const;
export type Cor = keyof typeof CORES;

type Tintas = (typeof CORES)[Cor];
const pinheiro = (x: number, altura: number, largura: number, cor: string) => `<path d="M${x} ${420 - altura}L${x + largura} 420H${x - largura}Z" fill="${cor}"/>`;

export const DESENHOS = {
  mar: {
    nome: "Mar",
    tracos: ({ luz, perto, chao }: Tintas) =>
      `<circle cx="148" cy="262" r="86" fill="${luz}"/><path d="M0 322C60 298 110 314 160 326C210 338 248 318 280 324V420H0Z" fill="${perto}"/><path d="M0 368C70 350 130 378 190 368C232 361 260 368 280 364V420H0Z" fill="${chao}"/>`,
  },
  farol: {
    nome: "Farol",
    tracos: ({ luz, perto, chao }: Tintas) =>
      `<path d="M150 196L280 150V244Z" fill="${luz}" fill-opacity="0.32"/><path d="M118 214H166L178 372H106Z" fill="${luz}"/><path d="M115 252H169L171 284H112Z" fill="${perto}"/><path d="M109 318H175L178 372H106Z" fill="${perto}"/><path d="M110 214H174V204H110Z" fill="${luz}"/><path d="M122 204V180H162V204Z" fill="${luz}"/><path d="M116 180L142 156L168 180Z" fill="${luz}"/><rect x="132" y="185" width="20" height="16" fill="${perto}"/><path d="M0 372C70 338 200 342 280 376V420H0Z" fill="${chao}"/>`,
  },
  serra: {
    nome: "Serra",
    tracos: ({ luz, perto, chao }: Tintas) =>
      `<circle cx="212" cy="212" r="34" fill="${luz}"/><path d="M0 387L96 226L192 387V420H0Z" fill="${perto}"/><path d="M96 226L122 270L104 262L90 276L74 263Z" fill="${luz}"/><path d="M92 420L204 274L280 370V420Z" fill="${chao}"/><path d="M204 274L228 304L210 298L198 310L184 300Z" fill="${luz}"/>`,
  },
  casa: {
    nome: "Casa",
    tracos: ({ luz, perto, chao }: Tintas) =>
      `<circle cx="176" cy="246" r="96" fill="${luz}"/><path d="M0 356C80 310 190 316 280 348V420H0Z" fill="${chao}"/><path d="M84 336V268L130 230L176 268V336Z" fill="${perto}"/><path d="M74 274L130 226L186 274L178 283L130 242L82 283Z" fill="${chao}"/><rect x="118" y="280" width="24" height="28" fill="${luz}"/><path d="M152 244V220H164V254Z" fill="${chao}"/>`,
  },
  bosque: {
    nome: "Bosque",
    tracos: ({ luz, perto, chao }: Tintas) =>
      `<circle cx="140" cy="236" r="62" fill="${luz}"/>${pinheiro(46, 190, 44, perto)}${pinheiro(84, 236, 52, perto)}${pinheiro(204, 228, 52, perto)}${pinheiro(240, 184, 40, perto)}${pinheiro(36, 128, 34, chao)}${pinheiro(112, 150, 38, chao)}${pinheiro(172, 120, 32, chao)}${pinheiro(242, 142, 36, chao)}`,
  },
} as const;
export type Desenho = keyof typeof DESENHOS;

export const ehCor = (x: unknown): x is Cor => typeof x === "string" && Object.hasOwn(CORES, x);
export const ehDesenho = (x: unknown): x is Desenho => typeof x === "string" && Object.hasOwn(DESENHOS, x);

export function ilustracao(desenho: string, cor: string): string {
  const tintas = CORES[ehCor(cor) ? cor : "petroleo"];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 420"><rect width="280" height="420" fill="${tintas.fundo}"/>${DESENHOS[ehDesenho(desenho) ? desenho : "mar"].tracos(tintas)}</svg>`;
}
