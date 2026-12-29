import { pedir } from "./api.ts";
import { sessaoAtual } from "./sessao.ts";

const TAMANHOS: [number, number][] = [[2000, 0.9], [1600, 0.86], [1300, 0.82], [1000, 0.76], [800, 0.7]];

export async function prepararImagem(arquivo: Blob, online: boolean): Promise<Blob> {
  let foto: ImageBitmap;
  try {
    foto = await createImageBitmap(arquivo);
  } catch {
    throw new Error("Não consegui ler essa imagem. Tente um arquivo JPG ou PNG.");
  }
  const tela = document.createElement("canvas");
  for (const [lado, qualidade] of online ? TAMANHOS.slice(1) : TAMANHOS) {
    const escala = Math.min(1, lado / Math.max(foto.width, foto.height));
    tela.width = Math.max(1, Math.round(foto.width * escala));
    tela.height = Math.max(1, Math.round(foto.height * escala));
    const pincel = tela.getContext("2d")!;
    pincel.fillStyle = "#ffffff";
    pincel.fillRect(0, 0, tela.width, tela.height);
    pincel.drawImage(foto, 0, 0, tela.width, tela.height);
    const jpeg = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", qualidade));
    if (jpeg && jpeg.size < (online ? 1_300_000 : 12_000_000)) return jpeg;
  }
  throw new Error("Não consegui preparar essa imagem. Tente uma menor.");
}

export async function enviarImagem(livroId: string, arquivo: File): Promise<string> {
  return (await pedir<{ id: string }>("POST", `/livros/${livroId}/imagens`, await prepararImagem(arquivo, sessaoAtual().modo === "online"))).id;
}
