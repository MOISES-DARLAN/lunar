ALTER TABLE livros ADD COLUMN dono_id TEXT NOT NULL DEFAULT 'local';
ALTER TABLE livros ADD COLUMN apagado_em TEXT;
ALTER TABLE livros ADD COLUMN capa_desenho TEXT NOT NULL DEFAULT 'mar';
ALTER TABLE livros ADD COLUMN capa_cor TEXT NOT NULL DEFAULT 'petroleo';
ALTER TABLE capitulos ADD COLUMN apagado_em TEXT;
ALTER TABLE imagens ADD COLUMN dados TEXT;
CREATE TABLE usuarios (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  sal TEXT NOT NULL,
  iteracoes INTEGER NOT NULL,
  criado_em TEXT NOT NULL,
  visto_em TEXT NOT NULL
);
CREATE TABLE sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criada_em TEXT NOT NULL,
  expira_em TEXT NOT NULL
);
CREATE TABLE pedidos_de_senha (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE,
  criado_em TEXT NOT NULL,
  expira_em TEXT
);
CREATE TABLE tentativas (
  chave TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  desde TEXT NOT NULL
);
CREATE INDEX livros_dono ON livros (dono_id, atualizado_em);
CREATE INDEX sessoes_usuario ON sessoes (usuario_id);
CREATE INDEX pedidos_usuario ON pedidos_de_senha (usuario_id);
CREATE INDEX imagens_livro ON imagens (livro_id);
CREATE INDEX ideias_livro ON ideias (livro_id);
CREATE INDEX papeis_livro ON papeis (livro_id);
CREATE INDEX personagens_livro ON personagens (livro_id);
CREATE INDEX relacoes_livro ON relacoes (livro_id);
CREATE INDEX relacoes_a ON relacoes (a_id);
CREATE INDEX relacoes_b ON relacoes (b_id);
CREATE INDEX lugares_livro ON lugares (livro_id);
CREATE INDEX lugares_pai ON lugares (pai_id);
CREATE INDEX etapas_livro ON etapas (livro_id);
CREATE INDEX perguntas_livro ON perguntas (livro_id);
CREATE INDEX capitulos_livro ON capitulos (livro_id);
CREATE INDEX versoes_livro ON versoes (livro_id);
CREATE INDEX personagem_lugar_livro ON personagem_lugar (livro_id);
CREATE INDEX personagem_lugar_pessoa ON personagem_lugar (personagem_id);
CREATE INDEX etapa_personagem_livro ON etapa_personagem (livro_id);
CREATE INDEX etapa_personagem_pessoa ON etapa_personagem (personagem_id);
CREATE INDEX etapa_lugar_livro ON etapa_lugar (livro_id);
CREATE INDEX etapa_lugar_lugar ON etapa_lugar (lugar_id);
CREATE INDEX capitulo_etapa_livro ON capitulo_etapa (livro_id);
CREATE INDEX capitulo_etapa_etapa ON capitulo_etapa (etapa_id);
CREATE INDEX importacoes_livro ON importacoes (livro_id, criado_em);
