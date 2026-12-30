export type Livro = {
  id: string; titulo: string; autor: string; dedicatoria: string; sinopse: string; sobre_autor: string;
  capa_id: string | null; titulo_na_capa: number; capa_desenho: string; capa_cor: string; mapa_no_livro: number; criado_em: string; atualizado_em: string;
};
export type DaCapa = Pick<Livro, "titulo" | "autor" | "capa_id" | "titulo_na_capa" | "capa_desenho" | "capa_cor">;
export type LivroNaLista = DaCapa & Pick<Livro, "id" | "atualizado_em"> & { capitulos: number; palavras: number; ultimo_capitulo: string | null };
export type Apagados = {
  livros: (DaCapa & { id: string; apagado_em: string; capitulos: number })[];
  capitulos: (Omit<DaCapa, "titulo"> & { id: string; titulo: string; palavras: number; apagado_em: string; livro_id: string; livro: string })[];
};
export type Conta = { id: string; nome: string; email: string };
export type Sessao = { modo: "local" | "online"; conta: Conta | null; robo: string | null; cuida?: boolean };
export type PedidoDeSenha = { id: string; nome: string; email: string; criado_em: string; com_link: number };
export type Ideia = { id: string; texto: string; virou_tipo: "personagem" | "lugar" | "etapa" | null; virou_id: string | null; ordem: number };
export type Papel = { id: string; nome: string; chave: string | null; ordem: number };
export type Personagem = {
  id: string; nome: string; papel_id: string | null; imagem_id: string | null; quem: string; aparencia: string;
  personalidade: string; quer: string; teme: string; segredo: string; historia: string; ordem: number;
};
export type Relacao = { id: string; a_id: string; b_id: string; a_e: string; b_e: string; texto: string; ordem: number };
export type Lugar = { id: string; pai_id: string | null; nome: string; descricao: string; imagem_id: string | null; mapa_x: number | null; mapa_y: number | null; mapa_tipo: string; no_mapa_id: string | null; ordem: number };
export type Etapa = { id: string; ato: 1 | 2 | 3; nome: string; explica: string; notas: string; altura: number; pulada: number; ordem: number };
export type Pergunta = { id: string; etapa_id: string; texto: string; resposta: string; ordem: number };
export type Capitulo = { id: string; titulo: string; palavras: number; pronto: number; revisao: number; ordem: number };
export type VersaoDoMapa = { id: string; dados: string; criado_em: string };
export type Versao = { id: string; palavras: number; criado_em: string };

export type Dados = {
  livro: Livro;
  ideias: Ideia[];
  papeis: Papel[];
  personagens: Personagem[];
  relacoes: Relacao[];
  lugares: Lugar[];
  etapas: Etapa[];
  perguntas: Pergunta[];
  capitulos: Capitulo[];
  personagem_lugar: { lugar_id: string; personagem_id: string }[];
  etapa_personagem: { etapa_id: string; personagem_id: string }[];
  etapa_lugar: { etapa_id: string; lugar_id: string }[];
  capitulo_etapa: { capitulo_id: string; etapa_id: string }[];
  mapas: { lugar_id: string | null; revisao: number }[];
  desfazer: { id: string; criado_em: string; itens: number } | null;
};

export type Tabela = "ideias" | "papeis" | "personagens" | "relacoes" | "lugares" | "etapas" | "perguntas" | "capitulos";
export type Ligacao = "personagem_lugar" | "etapa_personagem" | "etapa_lugar" | "capitulo_etapa";

export const CAMPOS_DO_PERSONAGEM = [
  ["quem", "Quem é"],
  ["aparencia", "Aparência"],
  ["personalidade", "Personalidade"],
  ["quer", "O que quer"],
  ["teme", "O que teme"],
  ["segredo", "Segredo"],
  ["historia", "História antes do livro"],
] as const;
export type CampoDoPersonagem = (typeof CAMPOS_DO_PERSONAGEM)[number][0];
