import { nomeDoArquivo } from "../../compartilhado/nomes.ts";
import { pedir } from "./api.ts";
import { baixar, emBase64 } from "./exportar.ts";
import { esvaziar } from "./fila.ts";
import { prepararImagem } from "./imagem.ts";
import { sessaoAtual } from "./sessao.ts";

type Linha = Record<string, unknown>;
type Pacote = { livro: { titulo: string }; tabelas: Record<string, Linha[]> };

export async function baixarCopia(livroId: string): Promise<void> {
  await esvaziar();
  const pacote = await pedir<Pacote>("GET", `/livros/${livroId}/copia`);
  for (const imagem of pacote.tabelas.imagens) {
    const dados = await emBase64(`/api/imagens/${String(imagem.id)}`).catch(() => null);
    if (dados) imagem.dados = dados.split(",")[1];
  }
  baixar(new Blob([JSON.stringify(pacote)], { type: "application/json" }), `${nomeDoArquivo(pacote.livro.titulo)} ${new Date().toLocaleDateString("sv-SE")}.lunar.json`);
}

export async function trazerCopia(arquivo: File): Promise<string> {
  let pacote: Pacote;
  try {
    pacote = JSON.parse(await arquivo.text()) as Pacote;
    if (typeof pacote?.tabelas !== "object") throw new Error();
  } catch {
    throw new Error("Este arquivo não é uma cópia de livro da Lunar, ou está incompleto.");
  }
  const online = sessaoAtual().modo === "online";
  const imagens = Array.isArray(pacote.tabelas.imagens) ? pacote.tabelas.imagens : [];
  const dados = new Map(imagens.filter((i) => typeof i.dados === "string").map((i) => [String(i.id), String(i.dados)]));
  pacote.tabelas.imagens = imagens.map(({ dados: _dados, ...resto }) => resto);
  if (online) pacote.tabelas.versoes = [];
  const novo = await pedir<{ id: string; imagens: Record<string, string> }>("POST", "/copias/arquivo", pacote);
  try {
    for (const [velha, texto] of dados) {
      if (!novo.imagens[velha]) continue;
      const bytes = Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
      await pedir("PUT", `/imagens/${novo.imagens[velha]}`, await prepararImagem(new Blob([bytes], { type: "image/jpeg" }), online));
    }
  } catch (erro) {
    await pedir("DELETE", `/livros/${novo.id}`).then(() => pedir("DELETE", `/apagados/livros/${novo.id}`)).catch(() => {});
    throw new Error(`Não consegui trazer as imagens, então desfiz a cópia. ${(erro as Error).message}`);
  }
  return novo.id;
}
