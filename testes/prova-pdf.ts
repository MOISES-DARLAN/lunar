import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { definirLivro, definirCapitulo } from "../compartilhado/pdf.ts";
import { documentoLongo, gerar } from "./apoio-pdf.ts";

mkdirSync(".temp", { recursive: true });
const inicio = Date.now();
const capitulos = Array.from({ length: 24 }, (_, i) => ({ numero: i + 1, titulo: i === 3 ? "" : i === 5 ? "Um título de capítulo comprido demais para caber numa linha só" : `A última luz de Pedramar ${i + 1}`, documento: documentoLongo(90) }));
const livro = { titulo: "O farol de Pedramar", autor: "Autor de Prova", dedicatoria: "Para quem ainda se lembra do caminho.", sinopse: "Quando a luz do farol se apaga, a névoa chega à vila e as pessoas começam a esquecer.", sobreAutor: "Escreve à noite.", capa: null as string | null, tituloNaCapa: true, desenho: "farol", cor: "lilas", capitulos };
writeFileSync(".temp/livro.pdf", await gerar(definirLivro(livro)));
console.log("livro em", Date.now() - inicio, "ms");
writeFileSync(".temp/capitulo.pdf", await gerar(definirCapitulo(livro.titulo, livro.autor, capitulos[5])));
if (existsSync(".temp/capa.jpg")) {
  const capa = "data:image/jpeg;base64," + readFileSync(".temp/capa.jpg").toString("base64");
  writeFileSync(".temp/com-imagem.pdf", await gerar(definirLivro({ ...livro, capa, capitulos: capitulos.slice(0, 2) })));
}
