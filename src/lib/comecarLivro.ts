import { pedir } from "./api.ts";
import { capaEscolhida, escolherCapa } from "./primeiraVez.ts";
import { caminho, ir } from "./rota.ts";

export async function comecarLivro(): Promise<void> {
  const { id } = await pedir<{ id: string }>("POST", "/livros", capaEscolhida());
  escolherCapa(null);
  ir(caminho(id, "comecar"));
}

export async function abrirExemplo(): Promise<void> {
  const { id, etapa } = await pedir<{ id: string; etapa: string | null }>("POST", "/livros/exemplo", {});
  ir(caminho(id, "enredo", etapa));
}
