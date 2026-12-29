import { pedir } from "./api.ts";

const MAIOR_LADO = 2000;

export async function enviarImagem(livroId: string, arquivo: File): Promise<string> {
  let foto: ImageBitmap;
  try {
    foto = await createImageBitmap(arquivo);
  } catch {
    throw new Error("Não consegui ler essa imagem. Tente um arquivo JPG ou PNG.");
  }
  const escala = Math.min(1, MAIOR_LADO / Math.max(foto.width, foto.height));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(foto.width * escala));
  tela.height = Math.max(1, Math.round(foto.height * escala));
  const pincel = tela.getContext("2d")!;
  pincel.fillStyle = "#ffffff";
  pincel.fillRect(0, 0, tela.width, tela.height);
  pincel.drawImage(foto, 0, 0, tela.width, tela.height);
  const jpeg = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.9));
  if (!jpeg) throw new Error("Não consegui preparar essa imagem.");
  return (await pedir<{ id: string }>("POST", `/livros/${livroId}/imagens`, jpeg)).id;
}
