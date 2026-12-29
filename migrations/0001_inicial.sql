CREATE TABLE livros (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  autor TEXT NOT NULL DEFAULT '',
  dedicatoria TEXT NOT NULL DEFAULT '',
  sinopse TEXT NOT NULL DEFAULT '',
  sobre_autor TEXT NOT NULL DEFAULT '',
  capa_id TEXT REFERENCES imagens(id) ON DELETE SET NULL,
  titulo_na_capa INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);
CREATE TABLE imagens (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  arquivo TEXT NOT NULL
);
CREATE TABLE ideias (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  virou_tipo TEXT,
  virou_id TEXT,
  ordem INTEGER NOT NULL
);
CREATE TABLE papeis (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  chave TEXT,
  ordem INTEGER NOT NULL
);
CREATE TABLE personagens (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  papel_id TEXT REFERENCES papeis(id) ON DELETE SET NULL,
  imagem_id TEXT REFERENCES imagens(id) ON DELETE SET NULL,
  quem TEXT NOT NULL DEFAULT '',
  aparencia TEXT NOT NULL DEFAULT '',
  personalidade TEXT NOT NULL DEFAULT '',
  quer TEXT NOT NULL DEFAULT '',
  teme TEXT NOT NULL DEFAULT '',
  segredo TEXT NOT NULL DEFAULT '',
  historia TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL
);
CREATE TABLE relacoes (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  a_id TEXT NOT NULL REFERENCES personagens(id) ON DELETE CASCADE,
  b_id TEXT NOT NULL REFERENCES personagens(id) ON DELETE CASCADE,
  a_e TEXT NOT NULL DEFAULT '',
  b_e TEXT NOT NULL DEFAULT '',
  texto TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL,
  CHECK (a_id <> b_id)
);
CREATE TABLE lugares (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  pai_id TEXT REFERENCES lugares(id) ON DELETE SET NULL,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  imagem_id TEXT REFERENCES imagens(id) ON DELETE SET NULL,
  ordem INTEGER NOT NULL
);
CREATE TABLE etapas (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  ato INTEGER NOT NULL CHECK (ato IN (1, 2, 3)),
  nome TEXT NOT NULL,
  explica TEXT NOT NULL DEFAULT '',
  notas TEXT NOT NULL DEFAULT '',
  altura INTEGER NOT NULL DEFAULT 50,
  pulada INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL
);
CREATE TABLE perguntas (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  etapa_id TEXT NOT NULL REFERENCES etapas(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  resposta TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL
);
CREATE TABLE capitulos (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL DEFAULT '',
  texto TEXT NOT NULL DEFAULT '',
  palavras INTEGER NOT NULL DEFAULT 0,
  pronto INTEGER NOT NULL DEFAULT 0,
  revisao INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL
);
CREATE TABLE versoes (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  capitulo_id TEXT NOT NULL REFERENCES capitulos(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  palavras INTEGER NOT NULL,
  criado_em TEXT NOT NULL
);
CREATE TABLE personagem_lugar (
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  lugar_id TEXT NOT NULL REFERENCES lugares(id) ON DELETE CASCADE,
  personagem_id TEXT NOT NULL REFERENCES personagens(id) ON DELETE CASCADE,
  PRIMARY KEY (lugar_id, personagem_id)
);
CREATE TABLE etapa_personagem (
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  etapa_id TEXT NOT NULL REFERENCES etapas(id) ON DELETE CASCADE,
  personagem_id TEXT NOT NULL REFERENCES personagens(id) ON DELETE CASCADE,
  PRIMARY KEY (etapa_id, personagem_id)
);
CREATE TABLE etapa_lugar (
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  etapa_id TEXT NOT NULL REFERENCES etapas(id) ON DELETE CASCADE,
  lugar_id TEXT NOT NULL REFERENCES lugares(id) ON DELETE CASCADE,
  PRIMARY KEY (etapa_id, lugar_id)
);
CREATE TABLE capitulo_etapa (
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  capitulo_id TEXT NOT NULL REFERENCES capitulos(id) ON DELETE CASCADE,
  etapa_id TEXT NOT NULL REFERENCES etapas(id) ON DELETE CASCADE,
  PRIMARY KEY (capitulo_id, etapa_id)
);
CREATE TABLE importacoes (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  registro TEXT NOT NULL,
  desfeita INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL
);
CREATE INDEX versoes_capitulo ON versoes (capitulo_id, criado_em);
CREATE INDEX perguntas_etapa ON perguntas (etapa_id);
