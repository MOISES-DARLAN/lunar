const TRACOS = {
  mais: "M10 3v14M3 10h14", seta: "M4 10h12M11 5l5 5-5 5", volta: "M16 10H4M9 5l-5 5 5 5", cima: "M10 16V4M5 9l5-5 5 5", baixo: "M10 4v12M5 11l5 5 5-5",
  lapis: "M4 16l1-4L14 3l3 3-9 9zM12 5l3 3", lixo: "M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11", baixar: "M10 3v10M6 9l4 4 4-4M4 17h12", subir: "M10 14V4M6 8l4-4 4 4M4 17h12",
  olho: "M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5zM10 8a2 2 0 100 4 2 2 0 000-4z", estante: "M4 3h3v14H4zM9 3h3v14H9zM14 4l3-.6 1 13.4-3 .3z",
  pessoas: "M7 9a3 3 0 100-6 3 3 0 000 6zM2 17c0-3 2-5 5-5s5 2 5 5M13 9a2.5 2.5 0 100-5M14 12c2 .4 4 2 4 5", lugar: "M10 18s6-6 6-10a6 6 0 10-12 0c0 4 6 10 6 10zM10 6a2 2 0 100 4 2 2 0 000-4z",
  ideia: "M7 14c-2-1-3-3-3-5a6 6 0 1112 0c0 2-1 4-3 5v2H7zM8 18h4", trama: "M2 14l4-5 4 3 4-8 4 6", folhas: "M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5",
  livro: "M3 4c3-1 5-1 7 1 2-2 4-2 7-1v12c-3-1-5-1-7 1-2-2-4-2-7-1zM10 5v12", pontos: "M4.5 10h.01M10 10h.01M15.5 10h.01", certo: "M4 10.5l4 4 8-9", foco: "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",
  sair: "M8 3H4v14h4M12 6l4 4-4 4M16 10H8", fechar: "M5 5l10 10M15 5L5 15", imagem: "M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4M13 8h.01", copiar: "M7 7h10v10H7zM13 7V3H3v10h4", relogio: "M10 3a7 7 0 100 14 7 7 0 000-14zM10 6v4l3 2", ajuda: "M10 3a7 7 0 100 14 7 7 0 000-14zM8 8a2 2 0 113 2c-.7.4-1 1-1 1.500M10 14h.01", ligar: "M8 12l4-4M7 9l-2 2a3 3 0 004 4l2-2M13 11l2-2a3 3 0 00-4-4L9 7",
};
export type NomeDeIcone = keyof typeof TRACOS;

export function Ic({ n }: { n: NomeDeIcone }) {
  return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={n === "pontos" ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRACOS[n]} /></svg>;
}
