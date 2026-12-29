import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { FONTES } from "../compartilhado/pdf.ts";

const pdfmake = createRequire(import.meta.url)("pdfmake");
const pasta = fileURLToPath(new URL("../public/fontes/", import.meta.url));
pdfmake.setFonts(Object.fromEntries(Object.entries(FONTES).map(([nome, f]) => [nome, Object.fromEntries(Object.entries(f).map(([k, v]) => [k, pasta + v]))])));
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy(() => true);

export async function gerar(definicao: TDocumentDefinitions): Promise<Buffer> {
  return pdfmake.createPdf(definicao).getBuffer();
}

const FRASES = [
  "Nara contou os degraus de novo: cento e doze para subir, cento e doze para descer, e nenhum deles levava para fora de Pedramar.",
  "Lá embaixo, a névoa já tinha engolido o cais; dava para ouvir os barcos batendo uns nos outros, sem ninguém para amarrá-los.",
  "— Você prometeu — disse Anselmo, sem levantar os olhos da lamparina apagada.",
  "O tio não respondeu. Passou o pano no vidro, devagar, como fazia toda noite, embora não houvesse mais fuligem para limpar, nem luz, nem razão alguma para continuar subindo aquela escada.",
  "Às vezes, à noite, o coração não sabia distinguir pressentimento de lembrança: órfãos, avós, pães, ação, ambíguo, güela.",
];

export function documentoLongo(quantos: number) {
  const content = Array.from({ length: quantos }, (_, i) => {
    if (i > 0 && i % 17 === 0) return { type: "horizontalRule" };
    const texto = Array.from({ length: 1 + (i % 4) }, (_, j) => FRASES[(i + j) % FRASES.length]).join(" ");
    const marks = i % 9 === 4 ? [{ type: "italic" }] : i % 11 === 5 ? [{ type: "bold" }] : undefined;
    return { type: "paragraph", content: [{ type: "text", text: texto, marks }, { type: "text", text: " Fim do trecho." }] };
  });
  return { type: "doc", content };
}
