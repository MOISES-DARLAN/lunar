import { Buffer } from "node:buffer";
import type { Linha } from "./banco.ts";
import { Recusa } from "./banco.ts";

export type Guardado = { arquivo: string; dados: string | null };

export interface Arquivos {
  guardar(bytes: Uint8Array): Guardado;
  ler(imagem: Linha): Uint8Array<ArrayBuffer> | null;
}

export function exigirJpeg(bytes: Uint8Array, limite: number): void {
  if (bytes.length > limite) throw new Recusa("Essa imagem é grande demais. Tente uma menor.");
  if (!(bytes.length > 100 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) throw new Recusa("Não consegui ler essa imagem. Tente um arquivo JPG ou PNG.");
}

export const noBanco: Arquivos = {
  guardar(bytes) {
    exigirJpeg(bytes, 1_400_000);
    return { arquivo: "", dados: Buffer.from(bytes).toString("base64") };
  },
  ler(imagem) {
    return typeof imagem.dados === "string" ? new Uint8Array(Buffer.from(imagem.dados, "base64")) : null;
  },
};
