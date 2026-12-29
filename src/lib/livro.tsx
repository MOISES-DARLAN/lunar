import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Dados, Ligacao, Livro, Tabela } from "../../compartilhado/tipos.ts";
import { pedir } from "./api.ts";
import { LuaViva } from "../pecas/LuaViva.tsx";
import { esvaziar, pendenteDe, salvar } from "./fila.ts";

type Acoes = {
  dados: Dados;
  recarregar: () => Promise<void>;
  mudar: (tabela: Tabela, id: string, campos: Record<string, unknown>) => void;
  mudarLivro: (campos: Partial<Livro>) => void;
  criar: (tabela: Tabela, campos: Record<string, unknown>) => Promise<string>;
  apagar: (tabela: Tabela, id: string) => Promise<void>;
  ligar: (ligacao: Ligacao, dono: string, ids: string[]) => Promise<void>;
  ordenar: (tabela: Tabela, ids: string[]) => Promise<void>;
  executar: <T>(metodo: string, caminho: string, corpo?: unknown) => Promise<T>;
  avisar: (texto: string) => void;
};

const Contexto = createContext<Acoes | null>(null);

export function useLivro(): Acoes {
  const acoes = useContext(Contexto);
  if (!acoes) throw new Error("Fora do livro");
  return acoes;
}

function comPendentes(dados: Dados): Dados {
  const tabelas: Tabela[] = ["ideias", "papeis", "personagens", "relacoes", "lugares", "etapas", "perguntas", "capitulos"];
  const novo = { ...dados, livro: { ...dados.livro, ...pendenteDe(`/livros/${dados.livro.id}`)?.corpo } };
  for (const tabela of tabelas) {
    (novo as Record<string, unknown>)[tabela] = dados[tabela].map((linha) => ({ ...linha, ...pendenteDe(`/itens/${tabela}/${linha.id}`)?.corpo }));
  }
  return novo;
}

export function ProvedorDoLivro({ id, children, aoFalhar }: { id: string; children: ReactNode; aoFalhar: (erro: string) => void }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [aviso, setAviso] = useState("");

  const recarregar = useCallback(async () => {
    await esvaziar();
    const novos = await pedir<Dados>("GET", `/livros/${id}`);
    setDados(comPendentes(novos));
  }, [id]);

  useEffect(() => {
    setDados(null);
    recarregar().catch((erro: Error) => aoFalhar(erro.message));
  }, [recarregar, aoFalhar]);

  useEffect(() => {
    if (!aviso) return;
    const relogio = setTimeout(() => setAviso(""), 6000);
    return () => clearTimeout(relogio);
  }, [aviso]);

  const acoes = useMemo(() => {
    const executar = async <T,>(metodo: string, caminho: string, corpo?: unknown): Promise<T> => {
      try {
        await esvaziar();
        const resposta = await pedir<T>(metodo, caminho, corpo);
        await recarregar();
        return resposta;
      } catch (erro) {
        setAviso((erro as Error).message);
        throw erro;
      }
    };
    return {
      recarregar,
      executar,
      avisar: setAviso,
      mudar: (tabela: Tabela, item: string, campos: Record<string, unknown>) => {
        setDados((d) => d && { ...d, [tabela]: (d[tabela] as { id: string }[]).map((l) => (l.id === item ? { ...l, ...campos } : l)) });
        salvar("PATCH", `/itens/${tabela}/${item}`, campos);
      },
      mudarLivro: (campos: Partial<Livro>) => {
        setDados((d) => d && { ...d, livro: { ...d.livro, ...campos } });
        salvar("PATCH", `/livros/${id}`, campos);
      },
      criar: async (tabela: Tabela, campos: Record<string, unknown>) => (await executar<{ id: string }>("POST", `/livros/${id}/novo/${tabela}`, campos)).id,
      apagar: async (tabela: Tabela, item: string) => void (await executar("DELETE", `/itens/${tabela}/${item}`)),
      ligar: async (ligacao: Ligacao, dono: string, ids: string[]) => void (await executar("PUT", `/ligacoes/${ligacao}/${dono}`, { ids })),
      ordenar: async (tabela: Tabela, ids: string[]) => void (await executar("PUT", `/livros/${id}/ordem/${tabela}`, { ids })),
    };
  }, [id, recarregar]);

  if (!dados) return <div className="carregando" role="status" aria-label="Abrindo o livro"><LuaViva cheia={1} inicio={0} /></div>;
  return (
    <Contexto.Provider value={{ dados, ...acoes }}>
      {children}
      <div role="status" className="aviso" hidden={!aviso}>{aviso}</div>
    </Contexto.Provider>
  );
}
