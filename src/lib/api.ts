export class ErroApi extends Error {
  status: number;
  constructor(mensagem: string, status: number) {
    super(mensagem);
    this.status = status;
  }
}

export const DESLIGADA = "A Lunar está desligada. Abra o atalho Lunar de novo; o que você escreveu está guardado neste navegador.";

export async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response;
  try {
    const binario = corpo instanceof Blob;
    resposta = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: corpo === undefined ? undefined : { "content-type": binario ? "image/jpeg" : "application/json" },
      body: corpo === undefined ? undefined : binario ? corpo : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi(DESLIGADA, 0);
  }
  const dados = await resposta.json().catch(() => null);
  if (dados === null) throw new ErroApi(DESLIGADA, 0);
  if (!resposta.ok) throw new ErroApi((dados as { erro?: string }).erro ?? "Não deu para concluir. Tente de novo.", resposta.status);
  return dados as T;
}
