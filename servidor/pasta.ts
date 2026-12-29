import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Arquivos } from "./arquivos.ts";
import { exigirJpeg } from "./arquivos.ts";
import { novoId } from "./banco.ts";

export const NOME_DE_IMAGEM = /^[0-9a-f-]{36}\.jpg$/;

export const naPasta = (pasta: string): Arquivos => ({
  guardar(bytes) {
    exigirJpeg(bytes, 15_000_000);
    mkdirSync(join(pasta, "imagens"), { recursive: true });
    const arquivo = `${novoId()}.jpg`;
    writeFileSync(join(pasta, "imagens", arquivo), bytes);
    return { arquivo, dados: null };
  },
  ler(imagem) {
    if (!NOME_DE_IMAGEM.test(String(imagem.arquivo))) return null;
    const caminho = join(pasta, "imagens", String(imagem.arquivo));
    return existsSync(caminho) ? new Uint8Array(readFileSync(caminho)) : null;
  },
});
