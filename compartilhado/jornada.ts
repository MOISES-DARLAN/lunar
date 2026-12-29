import type { Dados } from "./tipos.ts";

export const PAPEIS = [
  ["Herói", "heroi"],
  ["Mentor", "mentor"],
  ["Vilão", "vilao"],
  ["Aliado", "aliado"],
] as const;

type Modelo = { ato: 1 | 2 | 3; nome: string; altura: number; explica: string; perguntas: string[] };

export const JORNADA: Modelo[] = [
  { ato: 1, nome: "Mundo comum", altura: 88, explica: "A vida antes da aventura. Quem lê precisa conhecer {heroi} e entender o que há para perder.", perguntas: ["Como é um dia normal de {heroi}?", "O que falta na vida de {heroi}?"] },
  { ato: 1, nome: "Chamado", altura: 68, explica: "Algo quebra a rotina e mostra que não dá para continuar igual.", perguntas: ["O que acontece que muda tudo?", "O que se perde se {heroi} não fizer nada?"] },
  { ato: 1, nome: "Recusa", altura: 84, explica: "O medo fala mais alto. A hesitação mostra que o risco é de verdade.", perguntas: ["Por que {heroi} hesita?", "O que faz {heroi} mudar de ideia?"] },
  { ato: 1, nome: "Mentor", altura: 62, explica: "Alguém dá a {heroi} o que faltava para partir: um conselho, um objeto, uma verdade.", perguntas: ["O que {mentor} ensina ou revela a {heroi}?", "O que {heroi} leva consigo?"] },
  { ato: 1, nome: "Travessia", altura: 44, explica: "O ponto sem volta. A história sai do mundo conhecido.", perguntas: ["Que limite {heroi} atravessa?", "O que ou quem tenta impedir?"] },
  { ato: 2, nome: "Testes e aliados", altura: 52, explica: "{heroi} aprende as regras do novo mundo e descobre em quem confiar.", perguntas: ["Que provas aparecem no caminho?", "Como {aliado} ganha a confiança de {heroi}?"] },
  { ato: 2, nome: "Aproximação", altura: 30, explica: "A preparação antes do maior perigo. Os planos dão errado, as dúvidas voltam.", perguntas: ["Qual é o lugar mais perigoso da história?", "O que {heroi} precisa preparar?"] },
  { ato: 2, nome: "Provação", altura: 0, explica: "A pior hora. {heroi} enfrenta o maior medo e quase perde tudo.", perguntas: ["Como é o confronto entre {heroi} e {vilao}?", "O que {heroi} quase perde?"] },
  { ato: 2, nome: "Recompensa", altura: 26, explica: "{heroi} conquista algo, mas ainda não acabou.", perguntas: ["O que {heroi} conquista?", "Quanto isso custou?"] },
  { ato: 3, nome: "Volta", altura: 44, explica: "O caminho para casa também cobra seu preço.", perguntas: ["O que persegue {heroi} na volta?", "O que {heroi} precisa escolher?"] },
  { ato: 3, nome: "Ressurreição", altura: 14, explica: "A última prova. {heroi} mostra o quanto mudou.", perguntas: ["Qual é a última prova?", "O que {heroi} faz agora que não faria no começo?"] },
  { ato: 3, nome: "Retorno", altura: 56, explica: "{heroi} volta com algo que muda a vida de todos.", perguntas: ["O que {heroi} traz de volta?", "O que ficou diferente no mundo do começo?"] },
];

const NA_FALTA: Record<string, string> = {
  heroi: "quem vive a aventura",
  mentor: "quem orienta",
  vilao: "quem se opõe",
  aliado: "quem acompanha",
};

type Elenco = Pick<Dados, "papeis" | "personagens">;

export function quemTem(chave: string, { papeis, personagens }: Elenco): string | null {
  const ids = new Set(papeis.filter((p) => p.chave === chave).map((p) => p.id));
  return personagens.find((p) => p.papel_id !== null && ids.has(p.papel_id))?.nome.trim() || null;
}

export function preencher(texto: string, elenco: Elenco): string {
  const pronto = texto.replace(/\{(\w+)\}/g, (inteiro, chave: string) => (chave in NA_FALTA ? (quemTem(chave, elenco) ?? NA_FALTA[chave]) : inteiro));
  return pronto.charAt(0).toLocaleUpperCase("pt-BR") + pronto.slice(1);
}

export function papeisQueFaltam(textos: string[], elenco: Elenco) {
  const chaves = new Set(textos.flatMap((t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1])));
  return elenco.papeis.filter((p) => p.chave !== null && chaves.has(p.chave) && !quemTem(p.chave, elenco));
}

export type Fase = 0 | 1 | 2 | 3;
export const FASES = ["Vazia", "Com roteiro", "Escrevendo", "Pronta"];

export function faseDaEtapa(etapaId: string, dados: Dados): Fase {
  const ligados = new Set(dados.capitulo_etapa.filter((l) => l.etapa_id === etapaId).map((l) => l.capitulo_id));
  const capitulos = dados.capitulos.filter((c) => ligados.has(c.id));
  if (capitulos.length > 0 && capitulos.every((c) => c.pronto)) return 3;
  if (capitulos.some((c) => c.palavras > 0)) return 2;
  const notas = dados.etapas.find((e) => e.id === etapaId)?.notas.trim();
  return notas || dados.perguntas.some((p) => p.etapa_id === etapaId && p.resposta.trim()) ? 1 : 0;
}

export function faseDoCapitulo(capituloId: string, dados: Dados): Fase {
  const capitulo = dados.capitulos.find((c) => c.id === capituloId);
  if (!capitulo) return 0;
  if (capitulo.pronto) return 3;
  if (capitulo.palavras > 0) return 2;
  return dados.capitulo_etapa.some((l) => l.capitulo_id === capituloId && faseDaEtapa(l.etapa_id, dados) > 0) ? 1 : 0;
}
