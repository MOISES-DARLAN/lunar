CREATE TABLE mapas (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  lugar_id TEXT UNIQUE REFERENCES lugares(id) ON DELETE CASCADE,
  dados TEXT NOT NULL,
  revisao INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX mapas_do_mundo ON mapas (livro_id) WHERE lugar_id IS NULL;
CREATE INDEX mapas_livro ON mapas (livro_id);
CREATE TABLE mapa_versoes (
  id TEXT PRIMARY KEY,
  livro_id TEXT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  mapa_id TEXT NOT NULL REFERENCES mapas(id) ON DELETE CASCADE,
  dados TEXT NOT NULL,
  criado_em TEXT NOT NULL
);
CREATE INDEX mapa_versoes_livro ON mapa_versoes (livro_id);
CREATE INDEX mapa_versoes_mapa ON mapa_versoes (mapa_id, criado_em);
INSERT INTO mapas (id, livro_id, dados) SELECT lower(hex(randomblob(16))), id, mundo FROM livros WHERE mundo <> '';
UPDATE livros SET mundo = '' WHERE mundo <> '';
ALTER TABLE lugares ADD COLUMN no_mapa_id TEXT;
