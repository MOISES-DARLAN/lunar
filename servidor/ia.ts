import type { Acao } from "../compartilhado/pedidoIA.ts";
import { CAMPOS_DO_PERSONAGEM } from "../compartilhado/tipos.ts";
import type { Banco, Linha } from "./banco.ts";
import { Recusa, agora, inserir, listar, novoId, proximaOrdem, transacao, um } from "./banco.ts";

type Registro = {
  quantos: number;
  criados: { tabela: string; id: string; linha: Linha }[];
  mudados: { tabela: string; id: string; campo: string; antes: string; depois: string }[];
  ligados: { tabela: string; etapa_id: string; coluna: string; id: string }[];
};

const MUDAVEIS: Record<string, string[]> = {
  personagens: CAMPOS_DO_PERSONAGEM.map(([c]) => c),
  lugares: ["descricao"],
  perguntas: ["resposta"],
  etapas: ["notas"],
};
const baixo = (t: string) => t.trim().toLocaleLowerCase("pt-BR");
const texto = (x: unknown) => (typeof x === "string" ? x.trim().slice(0, 20000) : "");

export function importarDaIA(db: Banco, livroId: string, acoes: Acao[]): Registro {
  if (!Array.isArray(acoes) || acoes.length === 0 || acoes.length > 2000) throw new Recusa("Escolha pelo menos um item para trazer.");
  const registro: Registro = { quantos: 0, criados: [], mudados: [], ligados: [] };
  const criar = (tabela: string, linha: Linha) => {
    const completa: Linha & { id: string } = { id: novoId(), livro_id: livroId, ...linha, ordem: proximaOrdem(db, tabela, livroId) };
    inserir(db, tabela, completa);
    registro.criados.push({ tabela, id: completa.id, linha: completa });
    registro.quantos++;
    return completa.id;
  };
  transacao(db, () => {
    const mapa = (tabela: string) => new Map(listar<{ id: string; nome: string }>(db, `SELECT id, nome FROM ${tabela} WHERE livro_id = ? ORDER BY ordem DESC`, livroId).map((l) => [baixo(l.nome), l.id]));
    const personagens = mapa("personagens");
    const lugares = mapa("lugares");
    const papeis = mapa("papeis");
    const pais: [string, string][] = [];
    for (const a of acoes) {
      if (a.tipo === "personagem" && texto(a.nome) && !personagens.has(baixo(a.nome))) {
        const campos = Object.fromEntries(CAMPOS_DO_PERSONAGEM.map(([c]) => [c, texto(a.campos?.[c])]));
        personagens.set(baixo(a.nome), criar("personagens", { nome: texto(a.nome), papel_id: papeis.get(baixo(texto(a.papel))) ?? null, ...campos }));
      }
      if (a.tipo === "lugar" && texto(a.nome) && !lugares.has(baixo(a.nome))) {
        const id = criar("lugares", { nome: texto(a.nome), descricao: texto(a.descricao) });
        lugares.set(baixo(a.nome), id);
        pais.push([id, baixo(texto(a.dentro_de))]);
      }
    }
    for (const [id, pai] of pais) {
      const paiId = lugares.get(pai);
      if (!paiId || ficaEmCirculo(db, id, paiId)) continue;
      db.prepare("UPDATE lugares SET pai_id = ? WHERE id = ?").run(paiId, id);
      registro.criados.find((c) => c.id === id)!.linha.pai_id = paiId;
    }
    for (const a of acoes) {
      if (a.tipo === "relacao") {
        const de = personagens.get(baixo(texto(a.de)));
        const com = personagens.get(baixo(texto(a.com)));
        if (de && com && de !== com) criar("relacoes", { a_id: de, b_id: com, a_e: texto(a.de_e), b_e: texto(a.com_e), texto: texto(a.texto) });
      }
      if (a.tipo === "mudar" && MUDAVEIS[a.tabela]?.includes(a.campo)) {
        const linha = um(db, `SELECT ${a.campo} AS valor FROM ${a.tabela} WHERE id = ? AND livro_id = ?`, String(a.id), livroId);
        if (!linha) continue;
        const depois = texto(a.valor);
        db.prepare(`UPDATE ${a.tabela} SET ${a.campo} = ? WHERE id = ?`).run(depois, a.id);
        registro.mudados.push({ tabela: a.tabela, id: a.id, campo: a.campo, antes: String(linha.valor), depois });
        registro.quantos++;
      }
      if (a.tipo === "ligar" && um(db, "SELECT id FROM etapas WHERE id = ? AND livro_id = ?", String(a.etapa_id), livroId)) {
        const ligar = (tabela: string, coluna: string, quem: Map<string, string>, nomes: unknown) => {
          for (const nome of Array.isArray(nomes) ? nomes : []) {
            const id = quem.get(baixo(texto(nome)));
            if (!id) continue;
            const feito = db.prepare(`INSERT OR IGNORE INTO ${tabela} (livro_id, etapa_id, ${coluna}) VALUES (?, ?, ?)`).run(livroId, a.etapa_id, id);
            if (feito.changes) registro.ligados.push({ tabela, etapa_id: a.etapa_id, coluna, id });
          }
        };
        const antes = registro.ligados.length;
        ligar("etapa_personagem", "personagem_id", personagens, a.personagens);
        ligar("etapa_lugar", "lugar_id", lugares, a.lugares);
        if (registro.ligados.length > antes) registro.quantos++;
      }
    }
    if (registro.quantos === 0) throw new Recusa("Nenhum item pôde ser trazido. Confira a resposta da IA de novo.");
    inserir(db, "importacoes", { id: novoId(), livro_id: livroId, registro: JSON.stringify(registro), criado_em: agora() });
  });
  return registro;
}

export function desfazerImportacao(db: Banco, livroId: string, id: string): { mantidos: number } {
  const linha = um<{ registro: string; desfeita: number }>(db, "SELECT registro, desfeita FROM importacoes WHERE id = ? AND livro_id = ?", id, livroId);
  if (!linha || linha.desfeita) throw new Recusa("Essa importação já foi desfeita.", 409);
  const registro = JSON.parse(linha.registro) as Registro;
  let mantidos = 0;
  transacao(db, () => {
    for (const m of registro.mudados) {
      if (!db.prepare(`UPDATE ${m.tabela} SET ${m.campo} = ? WHERE id = ? AND ${m.campo} = ?`).run(m.antes, m.id, m.depois).changes) mantidos++;
    }
    for (const l of registro.ligados) db.prepare(`DELETE FROM ${l.tabela} WHERE etapa_id = ? AND ${l.coluna} = ?`).run(l.etapa_id, l.id);
    let restam = [...registro.criados].reverse();
    for (let antes = -1; antes !== restam.length; ) {
      antes = restam.length;
      restam = restam.filter((c) => {
        const atual = um(db, `SELECT * FROM ${c.tabela} WHERE id = ?`, c.id);
        if (!atual) return false;
        if (Object.entries(c.linha).some(([k, v]) => k !== "ordem" && atual[k] !== v) || foiUsado(db, c.tabela, c.id)) return true;
        db.prepare(`DELETE FROM ${c.tabela} WHERE id = ?`).run(c.id);
        return false;
      });
    }
    mantidos += restam.length;
    db.prepare("UPDATE importacoes SET desfeita = 1 WHERE id = ?").run(id);
  });
  return { mantidos };
}

function foiUsado(db: Banco, tabela: string, id: string): boolean {
  if (tabela === "personagens") {
    return !!um(db, "SELECT 1 AS x FROM relacoes WHERE a_id = ? OR b_id = ? UNION SELECT 1 FROM personagem_lugar WHERE personagem_id = ? UNION SELECT 1 FROM etapa_personagem WHERE personagem_id = ?", id, id, id, id);
  }
  if (tabela === "lugares") {
    return !!um(db, "SELECT 1 AS x FROM lugares WHERE pai_id = ? UNION SELECT 1 FROM personagem_lugar WHERE lugar_id = ? UNION SELECT 1 FROM etapa_lugar WHERE lugar_id = ?", id, id, id);
  }
  return false;
}

export function ficaEmCirculo(db: Banco, id: string, paiId: string): boolean {
  let atual: string | null | undefined = paiId;
  for (let i = 0; atual && i < 1000; i++) {
    if (atual === id) return true;
    atual = um<{ pai_id: string | null }>(db, "SELECT pai_id FROM lugares WHERE id = ?", atual)?.pai_id;
  }
  return false;
}
