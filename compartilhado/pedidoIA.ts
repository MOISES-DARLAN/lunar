import { preencher } from "./jornada.ts";
import type { CampoDoPersonagem, Dados } from "./tipos.ts";
import { CAMPOS_DO_PERSONAGEM } from "./tipos.ts";

export type Modo = "organizar" | "sugerir";
export type Acao =
  | { tipo: "personagem"; nome: string; papel: string; campos: Partial<Record<CampoDoPersonagem, string>> }
  | { tipo: "lugar"; nome: string; dentro_de: string; descricao: string }
  | { tipo: "relacao"; de: string; com: string; de_e: string; com_e: string; texto: string }
  | { tipo: "mudar"; tabela: "personagens" | "lugares" | "perguntas" | "etapas"; id: string; campo: string; valor: string }
  | { tipo: "ligar"; etapa_id: string; personagens: string[]; lugares: string[] };
export type Item = { onde: string; tipo: "novo" | "preenche" | "troca"; texto: string; antes: string; sugestao: boolean; acao: Acao };

const curto = (id: string) => id.slice(0, 8);
const igual = (a: string, b: string) => a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR");

export function montarPedido(dados: Dados, modo: Modo): string {
  const nome = new Map([...dados.personagens, ...dados.lugares].map((x) => [x.id, x.nome]));
  const papel = new Map(dados.papeis.map((p) => [p.id, p.nome]));
  const partes: string[] = [];
  partes.push(
    "Você vai me ajudar a organizar um livro de ficção em português do Brasil, seguindo a jornada do herói.",
    modo === "organizar"
      ? "Distribua as minhas ideias nas perguntas de cada etapa. Não invente nada: use só o que está escrito aqui. Se faltar informação, deixe a pergunta de fora da resposta."
      : 'Distribua as minhas ideias nas perguntas de cada etapa. Onde eu não tiver escrito nada, sugira algo coerente com a história e marque com "sugestao": true.',
    "Não escreva cenas, diálogos nem capítulos: quem escreve o livro sou eu. Cada resposta deve ter no máximo três frases.",
    "Não repita o que já está respondido, a não ser que uma ideia minha complete ou corrija a resposta. Nesse caso, mande a resposta inteira, já com o que eu tinha escrito.",
  );
  partes.push(`LIVRO: ${dados.livro.titulo}${dados.livro.sinopse.trim() ? `\n${dados.livro.sinopse.trim()}` : ""}`);
  if (dados.personagens.length) {
    partes.push(
      "PERSONAGENS\n" +
        dados.personagens
          .map((p) => {
            const campos = CAMPOS_DO_PERSONAGEM.filter(([c]) => p[c].trim()).map(([c, rotulo]) => `  ${rotulo}: ${p[c].trim()}`);
            return [`- ${p.nome}${p.papel_id ? ` (${papel.get(p.papel_id)})` : ""}`, ...campos].join("\n");
          })
          .join("\n"),
    );
  }
  if (dados.relacoes.length) {
    partes.push(
      "FAMÍLIA E RELAÇÕES\n" +
        dados.relacoes
          .map((r) => {
            const a = nome.get(r.a_id);
            const b = nome.get(r.b_id);
            const lados = [r.a_e.trim() && `${a} é ${r.a_e.trim()} de ${b}`, r.b_e.trim() && `${b} é ${r.b_e.trim()} de ${a}`].filter(Boolean).join("; ");
            return `- ${lados || `${a} e ${b}`}${r.texto.trim() ? `. ${r.texto.trim()}` : ""}`;
          })
          .join("\n"),
    );
  }
  if (dados.lugares.length) {
    partes.push(
      "LUGARES\n" +
        dados.lugares.map((l) => `- ${l.nome}${l.pai_id ? ` (dentro de ${nome.get(l.pai_id)})` : ""}${l.descricao.trim() ? `: ${l.descricao.trim()}` : ""}`).join("\n"),
    );
  }
  const soltas = dados.ideias.filter((i) => !i.virou_tipo);
  if (soltas.length) partes.push("IDEIAS SOLTAS\n" + soltas.map((i) => `- ${i.texto.trim()}`).join("\n"));
  partes.push(
    "ETAPAS DA HISTÓRIA\n" +
      dados.etapas
        .filter((e) => !e.pulada)
        .map((e) => {
          const perguntas = dados.perguntas.filter((p) => p.etapa_id === e.id).map((p) => `  [${curto(p.id)}] ${preencher(p.texto, dados)}\n    Resposta atual: ${p.resposta.trim() || "(vazia)"}`);
          return [`[${curto(e.id)}] ${e.nome} (${["início", "meio", "fim"][e.ato - 1]})`, ...(e.notas.trim() ? [`  Minhas notas: ${e.notas.trim()}`] : []), ...perguntas].join("\n");
        })
        .join("\n"),
  );
  partes.push(
    "Responda SOMENTE com um JSON neste formato, sem texto antes nem depois. Use os códigos entre colchetes exatamente como estão acima. Deixe de fora as listas que não precisar.\n" +
      JSON.stringify(
        {
          lunar: 1,
          etapas: [{ id: "código da etapa", respostas: [{ pergunta: "código da pergunta", texto: "resposta", sugestao: false }], personagens: ["nome"], lugares: ["nome"] }],
          personagens: [{ nome: "nome", papel: dados.papeis.map((p) => p.nome).join(" ou "), quem: "", aparencia: "", personalidade: "", quer: "", teme: "", segredo: "", historia: "", sugestao: false }],
          lugares: [{ nome: "nome", dentro_de: "nome do lugar maior ou vazio", descricao: "", sugestao: false }],
          relacoes: [{ de: "nome", com: "nome", de_e: "o que o primeiro é do segundo", com_e: "o que o segundo é do primeiro", texto: "como se dão", sugestao: false }],
        },
        null,
        2,
      ),
  );
  return partes.join("\n\n");
}

type Solto = Record<string, unknown>;
const objeto = (x: unknown): x is Solto => typeof x === "object" && x !== null && !Array.isArray(x);
const lista = (x: unknown): Solto[] => (Array.isArray(x) ? x.filter(objeto) : []);
const nomes = (x: unknown): string[] => (Array.isArray(x) ? x.filter((n): n is string => typeof n === "string").map((n) => n.trim()).filter(Boolean) : []);
const frase = (x: unknown): string => (typeof x === "string" ? x.trim().slice(0, 20000) : "");

export function lerResposta(texto: string): { ok: true; json: Solto } | { ok: false; erro: string } {
  const inicio = texto.indexOf("{");
  if (inicio < 0) return { ok: false, erro: "Não encontrei o JSON. Copie a resposta inteira da IA, do primeiro { até o último }." };
  let nivel = 0;
  let dentro = false;
  let fim = -1;
  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i];
    if (dentro) {
      if (c === "\\") i++;
      else if (c === '"') dentro = false;
    } else if (c === '"') dentro = true;
    else if (c === "{") nivel++;
    else if (c === "}" && --nivel === 0) {
      fim = i;
      break;
    }
  }
  if (fim < 0) return { ok: false, erro: "A resposta parece cortada no fim. Peça para a IA responder de novo e copie até o último }." };
  const trecho = texto.slice(inicio, fim + 1);
  for (const tentativa of [trecho, trecho.replace(/,(\s*[}\]])/g, "$1")]) {
    try {
      const json = JSON.parse(tentativa) as unknown;
      if (!objeto(json)) break;
      if (!["etapas", "personagens", "lugares", "relacoes"].some((k) => Array.isArray(json[k]))) {
        return { ok: false, erro: "Este JSON não está no formato da Lunar. Copie o pedido de novo e envie para a IA sem mudar o final dele." };
      }
      return { ok: true, json };
    } catch {
      continue;
    }
  }
  return { ok: false, erro: 'O JSON veio com erro de escrita. Peça para a IA: "corrija o JSON e mande de novo".' };
}

export function conferir(dados: Dados, json: Record<string, unknown>): Item[] {
  const itens: Item[] = [];
  const mudar = (onde: string, tabela: "personagens" | "lugares" | "perguntas" | "etapas", id: string, campo: string, antes: string, valor: string, sugestao: boolean) => {
    if (!valor || igual(antes, valor)) return;
    itens.push({ onde, tipo: antes.trim() ? "troca" : "preenche", texto: valor, antes: antes.trim(), sugestao, acao: { tipo: "mudar", tabela, id, campo, valor } });
  };
  const vistos = new Set<string>();
  const repetido = (chave: string) => {
    const k = chave.toLocaleLowerCase("pt-BR");
    if (vistos.has(k)) return true;
    vistos.add(k);
    return false;
  };

  for (const p of lista(json.personagens)) {
    const nome = frase(p.nome);
    if (!nome || repetido(`p:${nome}`)) continue;
    const sugestao = p.sugestao === true;
    const atual = dados.personagens.find((x) => igual(x.nome, nome));
    if (atual) {
      for (const [campo, rotulo] of CAMPOS_DO_PERSONAGEM) mudar(`${atual.nome}: ${rotulo.toLocaleLowerCase("pt-BR")}`, "personagens", atual.id, campo, atual[campo], frase(p[campo]), sugestao);
      continue;
    }
    const campos: Partial<Record<CampoDoPersonagem, string>> = {};
    for (const [campo] of CAMPOS_DO_PERSONAGEM) if (frase(p[campo])) campos[campo] = frase(p[campo]);
    const papel = dados.papeis.find((x) => igual(x.nome, frase(p.papel)))?.nome ?? "";
    const resumo = CAMPOS_DO_PERSONAGEM.filter(([c]) => campos[c]).map(([c, r]) => (c === "quem" ? campos[c] : `${r}: ${campos[c]}`)).join("\n");
    itens.push({ onde: papel ? `${nome} (${papel})` : nome, tipo: "novo", texto: resumo || "Ficha só com o nome", antes: "", sugestao, acao: { tipo: "personagem", nome, papel, campos } });
  }

  for (const l of lista(json.lugares)) {
    const nome = frase(l.nome);
    if (!nome || repetido(`l:${nome}`)) continue;
    const sugestao = l.sugestao === true;
    const atual = dados.lugares.find((x) => igual(x.nome, nome));
    if (atual) mudar(`${atual.nome}: descrição`, "lugares", atual.id, "descricao", atual.descricao, frase(l.descricao), sugestao);
    else {
      const dentro = frase(l.dentro_de);
      itens.push({ onde: dentro ? `${nome} (em ${dentro})` : nome, tipo: "novo", texto: frase(l.descricao) || "Lugar só com o nome", antes: "", sugestao, acao: { tipo: "lugar", nome, dentro_de: dentro, descricao: frase(l.descricao) } });
    }
  }

  const idDe = (nome: string) => dados.personagens.find((p) => igual(p.nome, nome))?.id;
  for (const r of lista(json.relacoes)) {
    const [de, com, de_e, com_e, texto] = [r.de, r.com, r.de_e, r.com_e, r.texto].map(frase);
    if (!de || !com || igual(de, com) || repetido(`r:${[de, com].map((n) => n.toLocaleLowerCase("pt-BR")).sort().join("|")}`)) continue;
    const [a, b] = [idDe(de), idDe(com)];
    if (a && b && dados.relacoes.some((x) => (x.a_id === a && x.b_id === b) || (x.a_id === b && x.b_id === a))) continue;
    const lados = [de_e && `${de} é ${de_e} de ${com}`, com_e && `${com} é ${com_e} de ${de}`].filter(Boolean).join("; ");
    itens.push({ onde: `${de} e ${com}`, tipo: "novo", texto: [lados, texto].filter(Boolean).join(". ") || "Ligação entre os dois", antes: "", sugestao: r.sugestao === true, acao: { tipo: "relacao", de, com, de_e, com_e, texto } });
  }

  for (const e of lista(json.etapas)) {
    const codigo = frase(e.id);
    const etapa = dados.etapas.find((x) => codigo && (curto(x.id) === codigo || x.id === codigo));
    if (!etapa) continue;
    for (const r of lista(e.respostas)) {
      const pergunta = dados.perguntas.find((p) => p.etapa_id === etapa.id && curto(p.id) === frase(r.pergunta).slice(0, 8));
      if (pergunta && !repetido(`q:${pergunta.id}`)) mudar(`${etapa.nome}: ${preencher(pergunta.texto, dados)}`, "perguntas", pergunta.id, "resposta", pergunta.resposta, frase(r.texto), r.sugestao === true);
    }
    const jaTem = (tabela: "etapa_personagem" | "etapa_lugar", id: string | undefined) =>
      id !== undefined && (tabela === "etapa_personagem" ? dados.etapa_personagem.some((x) => x.etapa_id === etapa.id && x.personagem_id === id) : dados.etapa_lugar.some((x) => x.etapa_id === etapa.id && x.lugar_id === id));
    const existe = (lado: "personagens" | "lugares", n: string) => dados[lado].some((x) => igual(x.nome, n)) || lista(json[lado]).some((x) => igual(frase(x.nome), n));
    const pessoas = nomes(e.personagens).filter((n) => existe("personagens", n) && !jaTem("etapa_personagem", idDe(n)));
    const lugares = nomes(e.lugares).filter((n) => existe("lugares", n) && !jaTem("etapa_lugar", dados.lugares.find((l) => igual(l.nome, n))?.id));
    if ((pessoas.length || lugares.length) && !repetido(`g:${etapa.id}`)) {
      const texto = [pessoas.length && `Quem aparece: ${pessoas.join(", ")}`, lugares.length && `Onde acontece: ${lugares.join(", ")}`].filter(Boolean).join("\n");
      itens.push({ onde: `${etapa.nome}: elenco e lugar`, tipo: "novo", texto, antes: "", sugestao: false, acao: { tipo: "ligar", etapa_id: etapa.id, personagens: pessoas, lugares } });
    }
  }
  return itens;
}
