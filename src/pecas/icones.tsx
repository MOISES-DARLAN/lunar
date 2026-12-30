const TRACOS = {
  mais: "M10 3v14M3 10h14", seta: "M4 10h12M11 5l5 5-5 5", volta: "M16 10H4M9 5l-5 5 5 5", cima: "M10 16V4M5 9l5-5 5 5", baixo: "M10 4v12M5 11l5 5 5-5",
  lapis: "M4 16l1-4L14 3l3 3-9 9zM12 5l3 3", lixo: "M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11", baixar: "M10 3v10M6 9l4 4 4-4M4 17h12", subir: "M10 14V4M6 8l4-4 4 4M4 17h12",
  olho: "M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5zM10 8a2 2 0 100 4 2 2 0 000-4z", estante: "M4 3h3v14H4zM9 3h3v14H9zM14 4l3-.6 1 13.4-3 .3z",
  pessoas: "M7 9a3 3 0 100-6 3 3 0 000 6zM2 17c0-3 2-5 5-5s5 2 5 5M13 9a2.5 2.5 0 100-5M14 12c2 .4 4 2 4 5", lugar: "M10 18s6-6 6-10a6 6 0 10-12 0c0 4 6 10 6 10zM10 6a2 2 0 100 4 2 2 0 000-4z",
  ideia: "M7 14c-2-1-3-3-3-5a6 6 0 1112 0c0 2-1 4-3 5v2H7zM8 18h4", trama: "M2 14l4-5 4 3 4-8 4 6", folhas: "M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5",
  livro: "M3 4c3-1 5-1 7 1 2-2 4-2 7-1v12c-3-1-5-1-7 1-2-2-4-2-7-1zM10 5v12", pontos: "M4.5 10h.01M10 10h.01M15.5 10h.01", certo: "M4 10.5l4 4 8-9", foco: "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",
  casa: "M3 10l7-6 7 6M5 9v8h10V9M8.500 17v-4h3v4", vai: "M8 5l5 5-5 5",
  menu: "M3 5h14M3 10h14M3 15h14", mao: "M10 3v14M3 10h14M10 3L8 5M10 3l2 2M10 17l-2-2M10 17l2-2M3 10l2-2M3 10l2 2M17 10l-2-2M17 10l-2 2", montanha: "M2 16L8 5l4 7 2-3 4 7zM6.500 8.500l1.500 1 1.500-1", onda: "M2 8c3-3 5-3 8 0s5 3 8 0M2 13c3-3 5-3 8 0s5 3 8 0", arvore: "M10 2L5 9h2.500L4 14h12l-3.500-5H15zM10 14v4", gota: "M10 2.500S4.500 9 4.500 12.500a5.500 5.500 0 0011 0C15.500 9 10 2.500 10 2.500z", estrada: "M7 3L4 17M13 3l3 14M10 4v2M10 9v2M10 14v2", borracha: "M8 16l-5-5 8-8 6 6-7 7zM7 7l6 6M8 16h9", sortear: "M3 6h3l7 8h4M14 11l3 3-3 3M3 14h3l2-2.300M11 8.300L13 6h4M14 3l3 3-3 3", desfazer: "M4 8h8a4 4 0 010 8H8M4 8l4-4M4 8l4 4", lua: "M16 12A7 7 0 018 4a7 7 0 108 8z", sol: "M10 6.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM10 2v1.500M10 16.500V18M2 10h1.500M16.500 10H18M4.300 4.300l1 1M14.700 14.700l1 1M4.300 15.700l1-1M14.700 5.300l1-1", pegadas: "M6 3c1.500 0 2 1.500 2 3s-.5 3-2 3-2-1.500-2-3 .5-3 2-3zM4.800 11.500h2.400M14 7c1.500 0 2 1.500 2 3s-.5 3-2 3-2-1.500-2-3 .5-3 2-3zM12.800 15.500h2.400", tudo: "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",
  sair: "M8 3H4v14h4M12 6l4 4-4 4M16 10H8", fechar: "M5 5l10 10M15 5L5 15", imagem: "M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4M13 8h.01", copiar: "M7 7h10v10H7zM13 7V3H3v10h4", relogio: "M10 3a7 7 0 100 14 7 7 0 000-14zM10 6v4l3 2", ajuda: "M10 3a7 7 0 100 14 7 7 0 000-14zM8 8a2 2 0 113 2c-.7.4-1 1-1 1.500M10 14h.01", ligar: "M8 12l4-4M7 9l-2 2a3 3 0 004 4l2-2M13 11l2-2a3 3 0 00-4-4L9 7",
};
export type NomeDeIcone = keyof typeof TRACOS;

export function Ic({ n }: { n: NomeDeIcone }) {
  return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={n === "pontos" ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRACOS[n]} /></svg>;
}
