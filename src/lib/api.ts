export class ErroApi extends Error {
  status: number;
  robo: boolean;
  constructor(mensagem: string, status: number, robo = false) {
    super(mensagem);
    this.status = status;
    this.robo = robo;
  }
}

export const VENCEU = "lunar:sessao-venceu";
let naNuvem = !["localhost", "127.0.0.1"].includes(location.hostname);
export const definirModo = (online: boolean) => void (naNuvem = online);
const semConexao = () => (naNuvem ? "Sem conexão. O que você escreveu está guardado neste navegador e será salvo quando a internet voltar." : "A Lunar está desligada. Abra o atalho Lunar de novo; o que você escreveu está guardado neste navegador.");

export async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response;
  const binario = corpo instanceof Blob;
  try {
    resposta = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: corpo === undefined ? undefined : { "content-type": binario ? "image/jpeg" : "application/json" },
      body: corpo === undefined ? undefined : binario ? corpo : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi(semConexao(), 0);
  }
  const dados = await resposta.json().catch(() => null);
  if (dados === null) throw new ErroApi(resposta.status >= 500 ? "A Lunar não respondeu agora. Vou tentar de novo." : semConexao(), resposta.status >= 500 ? 503 : 0);
  if (resposta.status === 401) window.dispatchEvent(new Event(VENCEU));
  if (!resposta.ok) throw new ErroApi((dados as { erro?: string }).erro ?? "Não deu para concluir. Tente de novo.", resposta.status, Boolean((dados as { robo?: boolean }).robo));
  return dados as T;
}
