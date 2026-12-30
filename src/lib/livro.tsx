import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Dados, Ligacao, Livro, Tabela } from "../../compartilhado/tipos.ts";
import { pedir } from "./api.ts";
import { vestirElenco } from "../pecas/cena.tsx";
import { LuaViva } from "../pecas/LuaViva.tsx";
import { useAviso } from "./aviso.tsx";
import { depoisDeSalvar, esvaziar, haPendentes, pendenteDe, salvar } from "./fila.ts";
import { livrosGuardados, textoNovo } from "./guardados.ts";

type Acoes = {
  dados: Dados;
  recarregar: () => Promise<void>;
  mudar: (tabela: Tabela, id: string, campos: Record<string, unknown>) => void;
  mudarLivro: (campos: Partial<Livro>) => void;
  mudarJa: (tabela: Tabela, id: string, campos: Record<string, unknown>) => Promise<void>;
  criar: (tabela: Tabela, campos: Record<string, unknown>) => Promise<string>;
  apagar: (tabela: Tabela, id: string) => Promise<void>;
  ligar: (ligacao: Ligacao, dono: string, ids: string[]) => Promise<void>;
  ordenar: (tabela: Tabela, ids: string[]) => Promise<void>;
  executar: <T>(metodo: string, caminho: string, corpo?: unknown) => Promise<T>;
  avisar: (texto: string) => void;
};

type Linha = Record<string, unknown> & { id: string };
const TABELAS: Tabela[] = ["ideias", "papeis", "personagens", "relacoes", "lugares", "etapas", "perguntas", "capitulos"];
const LIGACOES: Record<Ligacao, [string, string]> = {
  personagem_lugar: ["lugar_id", "personagem_id"],
  etapa_personagem: ["etapa_id", "personagem_id"],
  etapa_lugar: ["etapa_id", "lugar_id"],
  capitulo_etapa: ["capitulo_id", "etapa_id"],
};
const Contexto = createContext<Acoes | null>(null);

export function useLivro(): Acoes {
  const acoes = useContext(Contexto);
  if (!acoes) throw new Error("Fora do livro");
  return acoes;
}

const linhas = (dados: Dados, tabela: Tabela) => dados[tabela] as unknown as Linha[];
const trocar = (dados: Dados, partes: Record<string, unknown>) => ({ ...dados, ...partes }) as Dados;
const mudarLinha = (dados: Dados, tabela: Tabela, id: string, campos: Record<string, unknown>) => trocar(dados, { [tabela]: linhas(dados, tabela).map((l) => (l.id === id ? { ...l, ...campos } : l)) });

function comPendentes(dados: Dados): Dados {
  const livro = { ...dados.livro, ...pendenteDe(`/livros/${dados.livro.id}`)?.corpo };
  return trocar(dados, { livro, ...Object.fromEntries(TABELAS.map((t) => [t, linhas(dados, t).map((l) => ({ ...l, ...pendenteDe(`/itens/${t}/${l.id}`)?.corpo }))])) });
}

function semLinha(dados: Dados, tabela: Tabela, id: string): Dados {
  const alvo = linhas(dados, tabela).find((l) => l.id === id);
  const citada = (l: Record<string, unknown>) => Object.entries(l).some(([k, v]) => k.endsWith("_id") && v === id);
  return trocar(dados, {
    [tabela]: linhas(dados, tabela).filter((l) => l.id !== id).map((l) => (tabela === "lugares" && l.pai_id === id ? { ...l, pai_id: alvo?.pai_id ?? null } : l)),
    ...(tabela === "personagens" ? { relacoes: dados.relacoes.filter((r) => !citada(r)) } : {}),
    ...(tabela === "etapas" ? { perguntas: dados.perguntas.filter((p) => !citada(p)) } : {}),
    ...(tabela === "papeis" ? { personagens: dados.personagens.map((p) => (p.papel_id === id ? { ...p, papel_id: null } : p)) } : {}),
    ...(tabela === "ideias" ? {} : { ideias: dados.ideias.map((i) => (i.virou_id === id ? { ...i, virou_id: null, virou_tipo: null } : i)) }),
    ...Object.fromEntries((Object.keys(LIGACOES) as Ligacao[]).map((l) => [l, dados[l].filter((x) => !citada(x))])),
  });
}

function emOrdem(dados: Dados, tabela: Tabela, ids: string[]): Dados {
  const lugar = new Map(ids.map((id, i) => [id, i + 1]));
  const novas = linhas(dados, tabela).map((l) => ({ ...l, ordem: lugar.get(l.id) ?? Number(l.ordem) }) as Linha & { ordem: number; ato?: number });
  return trocar(dados, { [tabela]: novas.sort((a, b) => (a.ato ?? 0) - (b.ato ?? 0) || a.ordem - b.ordem) });
}

export function ProvedorDoLivro({ id, children, aoFalhar }: { id: string; children: ReactNode; aoFalhar: (erro: string) => void }) {
  const [dados, setDados] = useState<Dados | null>(() => (livrosGuardados.has(id) ? comPendentes(livrosGuardados.get(id)!) : null));
  useMemo(() => vestirElenco(dados?.personagens.map((p) => p.id) ?? []), [dados?.personagens]);
  const [avisar, aviso] = useAviso();
  const mudancas = useRef(0);
  const emCurso = useRef(0);

  const aplicar = useCallback((mudanca: (d: Dados) => Dados) => {
    mudancas.current++;
    setDados((d) => d && mudanca(d));
  }, []);

  const recarregar = useCallback(async () => {
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      const antes = mudancas.current;
      if (haPendentes()) await esvaziar();
      const novos = await pedir<Dados>("GET", `/livros/${id}`);
      if (!emCurso.current && mudancas.current === antes) return setDados(comPendentes(novos));
    }
  }, [id]);

  useEffect(() => {
    recarregar().catch((erro: Error) => (livrosGuardados.has(id) ? avisar(erro.message) : aoFalhar(erro.message)));
  }, [recarregar, aoFalhar, id]);
  useEffect(() => {
    if (dados) livrosGuardados.set(id, dados);
  }, [id, dados]);

  const acoes = useMemo(() => {
    const enviar = async <T,>(metodo: string, caminho: string, corpo?: unknown): Promise<T> => {
      emCurso.current++;
      try {
        return await depoisDeSalvar(() => pedir<T>(metodo, caminho, corpo));
      } catch (erro) {
        avisar((erro as Error).message);
        throw erro;
      } finally {
        emCurso.current--;
      }
    };
    const ja = (mudanca: (d: Dados) => Dados, metodo: string, caminho: string, corpo?: unknown) => {
      aplicar(mudanca);
      void enviar(metodo, caminho, corpo).catch(() => recarregar().catch(() => {}));
      return Promise.resolve();
    };
    return {
      recarregar,
      avisar,
      executar: async <T,>(metodo: string, caminho: string, corpo?: unknown): Promise<T> => {
        const resposta = await enviar<T>(metodo, caminho, corpo);
        await recarregar();
        return resposta;
      },
      mudar: (tabela: Tabela, item: string, campos: Record<string, unknown>) => {
        aplicar((d) => mudarLinha(d, tabela, item, campos));
        salvar("PATCH", `/itens/${tabela}/${item}`, campos);
      },
      mudarLivro: (campos: Partial<Livro>) => {
        aplicar((d) => ({ ...d, livro: { ...d.livro, ...campos } }));
        salvar("PATCH", `/livros/${id}`, campos);
      },
      mudarJa: (tabela: Tabela, item: string, campos: Record<string, unknown>) => ja((d) => mudarLinha(d, tabela, item, campos), "PATCH", `/itens/${tabela}/${item}`, campos),
      criar: async (tabela: Tabela, campos: Record<string, unknown>) => {
        const { linha } = await enviar<{ linha: Linha }>("POST", `/livros/${id}/novo/${tabela}`, campos);
        if (tabela === "capitulos") textoNovo(linha.id);
        aplicar((d) => trocar(d, { [tabela]: tabela === "ideias" ? [linha, ...linhas(d, tabela)] : tabela === "etapas" ? [...linhas(d, tabela), linha].sort((a, b) => Number(a.ato) - Number(b.ato) || Number(a.ordem) - Number(b.ordem)) : [...linhas(d, tabela), linha] }));
        return linha.id;
      },
      apagar: (tabela: Tabela, item: string) => ja((d) => semLinha(d, tabela, item), "DELETE", `/itens/${tabela}/${item}`),
      ligar: (ligacao: Ligacao, dono: string, ids: string[]) => {
        const [colunaDono, coluna] = LIGACOES[ligacao];
        return ja((d) => trocar(d, { [ligacao]: [...(d[ligacao] as Record<string, string>[]).filter((l) => l[colunaDono] !== dono), ...ids.map((x) => ({ [colunaDono]: dono, [coluna]: x }))] }), "PUT", `/ligacoes/${ligacao}/${dono}`, { ids });
      },
      ordenar: (tabela: Tabela, ids: string[]) => ja((d) => emOrdem(d, tabela, ids), "PUT", `/livros/${id}/ordem/${tabela}`, { ids }),
    };
  }, [id, recarregar, aplicar]);

  if (!dados) return <div className="carregando" role="status" aria-label="Abrindo o livro"><LuaViva cheia={1} inicio={0} /></div>;
  return <Contexto.Provider value={{ dados, ...acoes }}>{children}{aviso}</Contexto.Provider>;
}
