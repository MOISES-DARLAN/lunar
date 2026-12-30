import type { Banco } from "./banco.ts";
import { Recusa, sql, um } from "./banco.ts";

const MB = 1_000_000;
export const LIMITE_DA_CONTA = 25 * MB;
const LIMITE_DAS_IMAGENS = 18 * MB;
const LIMITE_DO_BANCO = 440 * MB;

const TEXTOS: Record<string, string[]> = {
  imagens: ["dados"],
  ideias: ["texto"],
  papeis: ["nome"],
  personagens: ["nome", "quem", "aparencia", "personalidade", "quer", "teme", "segredo", "historia"],
  relacoes: ["a_e", "b_e", "texto"],
  lugares: ["nome", "descricao"],
  mapas: ["dados"],
  mapa_versoes: ["dados"],
  etapas: ["nome", "explica", "notas"],
  perguntas: ["texto", "resposta"],
  capitulos: ["titulo", "texto"],
  versoes: ["texto"],
  importacoes: ["registro"],
};
const POR_LINHA = 120;

export async function medirEspaco(db: Banco, dono: string): Promise<number> {
  const partes = Object.entries(TEXTOS).map(([tabela, campos]) =>
    sql(`SELECT COALESCE(SUM(${POR_LINHA} + ${campos.map((c) => `COALESCE(octet_length(t.${c}), 0)`).join(" + ")}), 0) AS n FROM livros l JOIN ${tabela} t ON t.livro_id = l.id WHERE l.dono_id = ?`, dono),
  );
  partes.push(sql("SELECT COALESCE(SUM(500 + octet_length(titulo) + octet_length(autor) + octet_length(dedicatoria) + octet_length(sinopse) + octet_length(sobre_autor)), 0) AS n FROM livros WHERE dono_id = ?", dono));
  return (await db.consultar(partes)).reduce((soma, [linha]) => soma + Number(linha.n), 0);
}

export function exigirEspacoNoBanco(db: Banco): void {
  if ((db.tamanho?.() ?? 0) > LIMITE_DO_BANCO) throw new Recusa("O espaço deste período de teste acabou. Seus textos continuam sendo salvos, mas não cabem imagens nem livros novos.", 413);
}

export async function reservarEspaco(db: Banco, dono: string, bytes: number, pesado: boolean, limite = LIMITE_DA_CONTA): Promise<void> {
  const teto = pesado ? (limite * LIMITE_DAS_IMAGENS) / LIMITE_DA_CONTA : limite;
  const conta = await um<{ espaco: number }>(db, "UPDATE usuarios SET espaco = espaco + ? WHERE id = ? RETURNING espaco", bytes, dono);
  if (pesado) exigirEspacoNoBanco(db);
  if (!conta || conta.espaco <= teto) return;
  const real = await medirEspaco(db, dono);
  await db.gravar([sql("UPDATE usuarios SET espaco = ? WHERE id = ?", real, dono)]);
  if (real + bytes > teto) {
    throw new Recusa(pesado ? "Sua conta está quase sem espaço. Para trazer imagens ou livros, apague algo e esvazie os Apagados." : "Sua conta chegou ao limite de espaço. Apague imagens ou livros e esvazie os Apagados para continuar salvando.", 413);
  }
}
