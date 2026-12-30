import { nomeDoArquivo } from "../../compartilhado/nomes.ts";
import { FONTES, definirCapitulo, definirLivro } from "../../compartilhado/pdf.ts";
import { contarPalavras, lerDocumento } from "../../compartilhado/texto.ts";
import type { Dados } from "../../compartilhado/tipos.ts";
import { pedir } from "./api.ts";
import { esvaziar } from "./fila.ts";
import { paginaDoMapa } from "./mapaDoLivro.ts";

export type PDFPronto = { arquivo: Blob; nome: string; paginas: number };
type TextoDoCapitulo = { id: string; titulo: string; texto: string };

export function baixar(conteudo: Blob, nome: string) {
  const endereco = URL.createObjectURL(conteudo);
  const link = document.createElement("a");
  link.href = endereco;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
}

export async function emBase64(endereco: string): Promise<string> {
  const resposta = await fetch(endereco);
  if (!resposta.ok) throw new Error("Não encontrei um arquivo necessário para montar o PDF.");
  const blob = await resposta.blob();
  return new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result));
    leitor.onerror = () => falha(new Error("Não consegui ler um arquivo do PDF."));
    leitor.readAsDataURL(blob);
  });
}

let pronto: Promise<any> | null = null;
function carregarGerador() {
  pronto ??= (async () => {
    const modulo = await import("pdfmake/build/pdfmake");
    const pdfmake = modulo.default ?? modulo;
    const arquivos = [...new Set(Object.values(FONTES).flatMap((f) => Object.values(f)))];
    const conteudos = await Promise.all(arquivos.map(async (a) => [a, (await emBase64(`/fontes/${a}`)).split(",")[1]]));
    pdfmake.addVirtualFileSystem(Object.fromEntries(conteudos));
    pdfmake.setFonts(FONTES);
    return pdfmake;
  })().catch((erro) => {
    pronto = null;
    throw erro;
  });
  return pronto;
}

export const prepararPDF = () => carregarGerador().then(() => {}, () => {});

export async function exportarPDF(dados: Pick<Dados, "livro" | "lugares">, capituloId: string | null): Promise<PDFPronto> {
  const { livro } = dados;
  await esvaziar();
  const [gerador, textos] = await Promise.all([carregarGerador(), pedir<TextoDoCapitulo[]>("GET", `/livros/${livro.id}/textos`)]);
  const todos = textos.map((c, i) => ({ id: c.id, numero: i + 1, titulo: c.titulo.trim(), documento: lerDocumento(c.texto) }));
  const comTexto = todos.filter((c) => contarPalavras(c.documento) > 0);
  let definicao;
  let nome = livro.titulo;
  if (capituloId) {
    const capitulo = comTexto.find((c) => c.id === capituloId);
    if (!capitulo) throw new Error("Este capítulo ainda não tem texto.");
    definicao = definirCapitulo(livro.titulo, livro.autor, capitulo);
    nome = `${livro.titulo} - ${capitulo.numero}. ${capitulo.titulo || `Capítulo ${capitulo.numero}`}`;
  } else {
    if (!comTexto.length) throw new Error("Escreva pelo menos um capítulo antes de exportar o livro.");
    definicao = definirLivro({
      titulo: livro.titulo,
      autor: livro.autor,
      dedicatoria: livro.dedicatoria,
      sinopse: livro.sinopse,
      sobreAutor: livro.sobre_autor,
      capa: livro.capa_id ? await emBase64(`/api/imagens/${livro.capa_id}`) : null,
      tituloNaCapa: Boolean(livro.titulo_na_capa),
      desenho: livro.capa_desenho,
      cor: livro.capa_cor,
      mapa: livro.mapa_no_livro ? await paginaDoMapa(dados) : null,
      capitulos: comTexto.map((c, i) => ({ ...c, numero: i + 1 })),
    });
  }
  let paginas = 0;
  const { footer } = definicao;
  definicao.footer = (atual, total, tamanho) => {
    paginas = total;
    return typeof footer === "function" ? footer(atual, total, tamanho) : (footer ?? "");
  };
  const arquivo: Blob = await gerador.createPdf(definicao).getBlob();
  return { arquivo, paginas, nome: `${nomeDoArquivo(nome)}.pdf` };
}
