import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { CORES, ehCor, ilustracao } from "./capas.ts";
import type { No } from "./texto.ts";
import { textoPuro } from "./texto.ts";

const CM = 72 / 2.54;
export const LARGURA = 14 * CM;
export const ALTURA = 21 * CM;
const MARGEM: [number, number, number, number] = [54, 56, 54, 60];
const NOITE = "#0C2F36";
const TINTA = "#14282B";

export type CapituloPDF = { numero: number; titulo: string; documento: No };
export type LivroPDF = {
  titulo: string;
  autor: string;
  dedicatoria: string;
  sinopse: string;
  sobreAutor: string;
  capa: string | null;
  tituloNaCapa: boolean;
  desenho: string;
  cor: string;
  mapa?: string | null;
  capitulos: CapituloPDF[];
};

type Pedaco = { text: string; bold?: boolean; italics?: boolean };

function pedacos(no: No): Pedaco[] {
  return (no.content ?? []).flatMap((filho): Pedaco[] => {
    if (filho.type === "hardBreak") return [{ text: "\n" }];
    if (filho.type !== "text" || !filho.text) return pedacos(filho);
    const marcas = new Set((filho.marks ?? []).map((m) => m.type));
    return [{ text: filho.text, bold: marcas.has("bold") || undefined, italics: marcas.has("italic") || undefined }];
  });
}

export function paragrafos(documento: No): Content[] {
  const saida: Content[] = [];
  let primeiro = true;
  for (const no of documento.content ?? []) {
    if (no.type === "horizontalRule") {
      saida.push({ text: "* * *", alignment: "center", margin: [0, 12, 0, 12] });
      primeiro = true;
      continue;
    }
    if (textoPuro(no).trim() === "") {
      saida.push({ text: " " });
      primeiro = true;
      continue;
    }
    saida.push({ text: pedacos(no), alignment: "justify", leadingIndent: primeiro ? 0 : 16 });
    primeiro = false;
  }
  return saida;
}

function abertura(capitulo: CapituloPDF, novaPagina: boolean, noSumario: boolean): Content[] {
  const titulo = capitulo.titulo.trim();
  const saida: Content[] = [];
  if (titulo) saida.push({ text: String(capitulo.numero), fontSize: 14, margin: [0, 64, 0, 4], pageBreak: novaPagina ? "before" : undefined });
  const nome = titulo || `Capítulo ${capitulo.numero}`;
  saida.push({
    text: nome,
    fontSize: 24,
    bold: true,
    lineHeight: 0.9,
    margin: [0, titulo ? 0 : 64, 0, 28],
    pageBreak: !titulo && novaPagina ? "before" : undefined,
    ...(noSumario ? { tocItem: true, tocStyle: { fontSize: 12 }, tocMargin: [0, 5, 0, 0] } : {}),
  } as Content);
  return saida;
}

function tamanhoDoTitulo(titulo: string): number {
  const maior = Math.max(...titulo.split(/\s+/).map((p) => p.length), 1);
  const porTamanho = titulo.length <= 24 ? 40 : titulo.length <= 60 ? 32 : 24;
  return Math.min(porTamanho, Math.floor(520 / maior));
}

function fundo(cor: string): Content {
  return { canvas: [{ type: "rect", x: 0, y: 0, w: LARGURA, h: ALTURA, color: cor }], absolutePosition: { x: 0, y: 0 } };
}

const tintasDe = (cor: string) => CORES[ehCor(cor) ? cor : "petroleo"];

function capa(livro: LivroPDF): Content[] {
  const letra = livro.capa ? "#FFFFFF" : tintasDe(livro.cor).texto;
  const partes: Content[] = livro.capa
    ? [{ image: livro.capa, cover: { width: LARGURA, height: ALTURA }, absolutePosition: { x: 0, y: 0 } } as Content]
    : [{ svg: ilustracao(livro.desenho, livro.cor), width: LARGURA, height: ALTURA, absolutePosition: { x: 0, y: 0 } } as Content];
  if (livro.capa && !livro.tituloNaCapa) return [...partes, { text: " " }];
  if (livro.capa) partes.push({ canvas: [{ type: "rect", x: 0, y: 0, w: LARGURA, h: 190, color: NOITE, fillOpacity: 0.78 }], absolutePosition: { x: 0, y: 0 } });
  partes.push({
    stack: [
      { text: livro.titulo, fontSize: tamanhoDoTitulo(livro.titulo), font: "AlegreyaForte", lineHeight: 0.8, color: letra },
      { text: livro.autor || " ", fontSize: 15, color: letra, margin: [0, 10, 0, 0] },
    ],
    margin: [-18, -14, -18, 0],
  });
  return partes;
}

function base(titulo: string, autor: string): Omit<TDocumentDefinitions, "content"> {
  return {
    pageSize: { width: LARGURA, height: ALTURA },
    pageMargins: MARGEM,
    info: { title: titulo, author: autor, creator: "Artifex Lunar" },
    language: "pt-BR",
    defaultStyle: { font: "Alegreya", fontSize: 11.5, lineHeight: 1.28, color: TINTA },
  } as Omit<TDocumentDefinitions, "content">;
}

const numeroDaPagina = (pagina: number): Content => ({ text: String(pagina), alignment: "center", fontSize: 10, margin: [0, 24, 0, 0] });

export function definirLivro(livro: LivroPDF): TDocumentDefinitions {
  const conteudo: Content[] = [...capa(livro)];
  conteudo.push(
    { text: livro.titulo, fontSize: Math.min(30, tamanhoDoTitulo(livro.titulo)), font: "AlegreyaForte", lineHeight: 1.05, alignment: "center", margin: [0, 150, 0, 14], pageBreak: "before" },
    { text: livro.autor || " ", fontSize: 14, alignment: "center" },
  );
  let semNumero = 2;
  if (livro.dedicatoria.trim()) {
    conteudo.push({ text: livro.dedicatoria.trim(), italics: true, alignment: "right", margin: [70, 150, 0, 0], pageBreak: "before" });
    semNumero = 3;
  }
  if (livro.mapa) {
    conteudo.push({ text: " ", pageBreak: "before", fontSize: 1 }, { svg: livro.mapa, width: LARGURA, height: ALTURA, absolutePosition: { x: 0, y: 0 } } as Content);
    semNumero++;
  }
  conteudo.push({ toc: { title: { text: "Sumário", fontSize: 24, bold: true, margin: [0, 40, 0, 18] } }, pageBreak: "before" } as Content);
  for (const capitulo of livro.capitulos) conteudo.push(...abertura(capitulo, true, true), ...paragrafos(capitulo.documento));
  if (livro.sobreAutor.trim()) {
    conteudo.push(
      { text: "Sobre o autor", fontSize: 24, bold: true, margin: [0, 64, 0, 18], pageBreak: "before" },
      { text: livro.sobreAutor.trim(), alignment: "justify" },
    );
  }
  const sinopse = livro.sinopse.trim();
  conteudo.push(
    { text: " ", pageBreak: "before", fontSize: 1 },
    fundo(tintasDe(livro.cor).fundo),
    { text: sinopse || " ", color: tintasDe(livro.cor).texto, fontSize: sinopse.length > 700 ? 11 : 13.5, lineHeight: 1.35, margin: [0, 24, 0, 0] },
    { text: livro.autor || " ", color: tintasDe(livro.cor).texto, fontSize: 11, absolutePosition: { x: MARGEM[0], y: ALTURA - 92 } },
  );
  return {
    ...base(livro.titulo, livro.autor),
    content: conteudo,
    footer: (pagina, total) => (pagina <= semNumero || pagina === total ? { text: "" } : numeroDaPagina(pagina)),
  };
}

export function definirCapitulo(tituloDoLivro: string, autor: string, capitulo: CapituloPDF): TDocumentDefinitions {
  return {
    ...base(`${tituloDoLivro}: ${capitulo.titulo || `Capítulo ${capitulo.numero}`}`, autor),
    content: [...abertura(capitulo, false, false), ...paragrafos(capitulo.documento)],
    footer: (pagina) => numeroDaPagina(pagina),
  };
}

export const FONTES = {
  Alegreya: { normal: "Alegreya_400Regular.ttf", italics: "Alegreya_400Regular_Italic.ttf", bold: "Alegreya_700Bold.ttf", bolditalics: "Alegreya_700Bold_Italic.ttf" },
  AlegreyaForte: { normal: "Alegreya_800ExtraBold.ttf", italics: "Alegreya_800ExtraBold.ttf", bold: "Alegreya_800ExtraBold.ttf", bolditalics: "Alegreya_800ExtraBold.ttf" },
};
