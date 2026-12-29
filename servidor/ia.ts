import type { Acao } from "../compartilhado/pedidoIA.ts";
import type { Dados } from "../compartilhado/tipos.ts";
import { CAMPOS_DO_PERSONAGEM } from "../compartilhado/tipos.ts";
import type { Banco, Comando, Linha } from "./banco.ts";
import { Recusa, agora, inserir, novoId, sql, um } from "./banco.ts";
import { lerTudo } from "./livros.ts";

type Criavel = "personagens" | "lugares" | "relacoes";
type Registro = {
  quantos: number;
  criados: { tabela: Criavel; id: string; linha: Linha }[];
  mudados: { tabela: string; id: string; campo: string; antes: string; depois: string }[];
  ligados: { tabela: "etapa_personagem" | "etapa_lugar"; etapa_id: string; coluna: "personagem_id" | "lugar_id"; id: string }[];
};

const MUDAVEIS: Record<string, string[]> = {
  personagens: CAMPOS_DO_PERSONAGEM.map(([c]) => c),
  lugares: ["descricao"],
  perguntas: ["resposta"],
  etapas: ["notas"],
};
const baixo = (t: string) => t.trim().toLocaleLowerCase("pt-BR");
const texto = (x: unknown) => (typeof x === "string" ? x.trim().slice(0, 20000) : "");
const linhasDe = (dados: Dados, tabela: string) => (dados as unknown as Record<string, Linha[]>)[tabela];

export function ficaEmCirculo(pais: Map<string, string | null>, id: string, paiId: string): boolean {
  let atual: string | null | undefined = paiId;
  for (let i = 0; atual && i < 1000; i++) {
    if (atual === id) return true;
    atual = pais.get(atual);
  }
  return false;
}

export async function importarDaIA(db: Banco, livroId: string, acoes: Acao[]): Promise<Registro> {
  if (!Array.isArray(acoes) || acoes.length === 0 || acoes.length > 2000) throw new Recusa("Escolha pelo menos um item para trazer.");
  const dados = await lerTudo(db, livroId);
  const registro: Registro = { quantos: 0, criados: [], mudados: [], ligados: [] };
  const mapa = (lista: { id: string; nome: string }[]) => new Map([...lista].reverse().map((l) => [baixo(l.nome), l.id]));
  const [personagens, lugares, papeis] = [mapa(dados.personagens), mapa(dados.lugares), mapa(dados.papeis)];
  const ordens = Object.fromEntries((["personagens", "lugares", "relacoes"] as const).map((t) => [t, Math.max(0, ...dados[t].map((l) => l.ordem))]));
  const criar = (tabela: Criavel, linha: Linha) => {
    const completa = { id: novoId(), livro_id: livroId, ...linha, ordem: ++ordens[tabela] };
    registro.criados.push({ tabela, id: completa.id, linha: completa });
    registro.quantos++;
    return completa.id;
  };
  const dentro: [string, string][] = [];
  for (const a of acoes) {
    if (a?.tipo === "personagem" && texto(a.nome) && !personagens.has(baixo(a.nome))) {
      const campos = Object.fromEntries(CAMPOS_DO_PERSONAGEM.map(([c]) => [c, texto(a.campos?.[c])]));
      personagens.set(baixo(a.nome), criar("personagens", { nome: texto(a.nome), papel_id: papeis.get(baixo(texto(a.papel))) ?? null, ...campos }));
    }
    if (a?.tipo === "lugar" && texto(a.nome) && !lugares.has(baixo(a.nome))) {
      const id = criar("lugares", { nome: texto(a.nome), descricao: texto(a.descricao), pai_id: null });
      lugares.set(baixo(a.nome), id);
      dentro.push([id, baixo(texto(a.dentro_de))]);
    }
  }
  const pais = new Map(dados.lugares.map((l) => [l.id, l.pai_id]));
  for (const [id, nome] of dentro) {
    const pai = lugares.get(nome);
    if (!pai || ficaEmCirculo(pais, id, pai)) continue;
    pais.set(id, pai);
    registro.criados.find((c) => c.id === id)!.linha.pai_id = pai;
  }
  const jaLigado = new Set([...dados.etapa_personagem.map((l) => `${l.etapa_id}${l.personagem_id}`), ...dados.etapa_lugar.map((l) => `${l.etapa_id}${l.lugar_id}`)]);
  for (const a of acoes) {
    if (a?.tipo === "relacao") {
      const [de, com] = [personagens.get(baixo(texto(a.de))), personagens.get(baixo(texto(a.com)))];
      if (de && com && de !== com) criar("relacoes", { a_id: de, b_id: com, a_e: texto(a.de_e), b_e: texto(a.com_e), texto: texto(a.texto) });
    }
    if (a?.tipo === "mudar" && Object.hasOwn(MUDAVEIS, a.tabela) && MUDAVEIS[a.tabela].includes(a.campo)) {
      const linha = linhasDe(dados, a.tabela).find((l) => l.id === a.id);
      if (!linha) continue;
      registro.mudados.push({ tabela: a.tabela, id: a.id, campo: a.campo, antes: String(linha[a.campo]), depois: texto(a.valor) });
      registro.quantos++;
    }
    if (a?.tipo === "ligar" && dados.etapas.some((e) => e.id === a.etapa_id)) {
      const antes = registro.ligados.length;
      const ligar = (tabela: "etapa_personagem" | "etapa_lugar", coluna: "personagem_id" | "lugar_id", quem: Map<string, string>, nomes: unknown) => {
        for (const nome of Array.isArray(nomes) ? nomes : []) {
          const id = quem.get(baixo(texto(nome)));
          if (!id || jaLigado.has(a.etapa_id + id)) continue;
          jaLigado.add(a.etapa_id + id);
          registro.ligados.push({ tabela, etapa_id: a.etapa_id, coluna, id });
        }
      };
      ligar("etapa_personagem", "personagem_id", personagens, a.personagens);
      ligar("etapa_lugar", "lugar_id", lugares, a.lugares);
      if (registro.ligados.length > antes) registro.quantos++;
    }
  }
  if (registro.quantos === 0) throw new Recusa("Nenhum item pôde ser trazido. Confira a resposta da IA de novo.");
  await db.gravar([
    ...registro.criados.map((c) => inserir(c.tabela, c.tabela === "lugares" ? { ...c.linha, pai_id: null } : c.linha)),
    ...registro.criados.filter((c) => c.tabela === "lugares" && c.linha.pai_id).map((c) => sql("UPDATE lugares SET pai_id = ? WHERE id = ?", c.linha.pai_id, c.id)),
    ...registro.mudados.map((m) => sql(`UPDATE ${m.tabela} SET ${m.campo} = ? WHERE id = ?`, m.depois, m.id)),
    ...registro.ligados.map((l) => sql(`INSERT OR IGNORE INTO ${l.tabela} (livro_id, etapa_id, ${l.coluna}) VALUES (?, ?, ?)`, livroId, l.etapa_id, l.id)),
    inserir("importacoes", { id: novoId(), livro_id: livroId, registro: JSON.stringify(registro), criado_em: agora() }),
  ]);
  return registro;
}

export async function desfazerImportacao(db: Banco, livroId: string, id: string): Promise<{ mantidos: number }> {
  const linha = await um<{ registro: string; desfeita: number }>(db, "SELECT registro, desfeita FROM importacoes WHERE id = ? AND livro_id = ?", id, livroId);
  if (!linha || linha.desfeita) throw new Recusa("Essa importação já foi desfeita.", 409);
  const registro = JSON.parse(linha.registro) as Registro;
  const dados = await lerTudo(db, livroId);
  const comandos: Comando[] = [];
  let mantidos = 0;
  for (const m of registro.mudados) {
    if (linhasDe(dados, m.tabela).find((l) => l.id === m.id)?.[m.campo] !== m.depois) mantidos++;
    else comandos.push(sql(`UPDATE ${m.tabela} SET ${m.campo} = ? WHERE id = ? AND ${m.campo} = ?`, m.antes, m.id, m.depois));
  }
  const soltos = new Set(registro.ligados.map((l) => `${l.etapa_id}${l.id}`));
  for (const l of registro.ligados) comandos.push(sql(`DELETE FROM ${l.tabela} WHERE etapa_id = ? AND ${l.coluna} = ?`, l.etapa_id, l.id));
  const saiu = new Set<string>();
  const emUso = (tabela: Criavel, alvo: string) => {
    if (tabela === "personagens") {
      return dados.relacoes.some((r) => !saiu.has(r.id) && (r.a_id === alvo || r.b_id === alvo)) || dados.personagem_lugar.some((l) => l.personagem_id === alvo) || dados.etapa_personagem.some((l) => l.personagem_id === alvo && !soltos.has(l.etapa_id + alvo));
    }
    if (tabela === "lugares") {
      return dados.lugares.some((l) => !saiu.has(l.id) && l.pai_id === alvo) || dados.personagem_lugar.some((l) => l.lugar_id === alvo) || dados.etapa_lugar.some((l) => l.lugar_id === alvo && !soltos.has(l.etapa_id + alvo));
    }
    return false;
  };
  let restam = [...registro.criados].reverse();
  for (let antes = -1; antes !== restam.length; ) {
    antes = restam.length;
    restam = restam.filter((c) => {
      const atual = linhasDe(dados, c.tabela).find((l) => l.id === c.id);
      if (!atual) return false;
      if (Object.entries(c.linha).some(([k, v]) => k !== "ordem" && atual[k] !== v) || emUso(c.tabela, c.id)) return true;
      saiu.add(c.id);
      comandos.push(sql(`DELETE FROM ${c.tabela} WHERE id = ?`, c.id));
      return false;
    });
  }
  comandos.push(sql("UPDATE importacoes SET desfeita = 1 WHERE id = ?", id));
  await db.gravar(comandos);
  return { mantidos: mantidos + restam.length };
}
