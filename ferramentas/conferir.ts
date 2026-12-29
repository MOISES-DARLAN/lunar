import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const consulta = `SELECT ROW_NUMBER() OVER (ORDER BY u.criado_em) AS conta, substr(u.criado_em, 1, 16) AS criada, substr(u.visto_em, 1, 16) AS entrou,
  (SELECT COUNT(*) FROM livros l WHERE l.dono_id = u.id AND l.apagado_em IS NULL) AS livros,
  (SELECT COUNT(*) FROM personagens p JOIN livros l ON l.id = p.livro_id WHERE l.dono_id = u.id) AS personagens,
  (SELECT COUNT(*) FROM perguntas p JOIN livros l ON l.id = p.livro_id WHERE l.dono_id = u.id AND p.resposta <> '') AS respostas,
  (SELECT COUNT(*) FROM capitulos c JOIN livros l ON l.id = c.livro_id WHERE l.dono_id = u.id AND c.apagado_em IS NULL) AS capitulos,
  (SELECT COALESCE(SUM(c.palavras), 0) FROM capitulos c JOIN livros l ON l.id = c.livro_id WHERE l.dono_id = u.id AND c.apagado_em IS NULL) AS palavras,
  (SELECT COUNT(*) FROM versoes v JOIN livros l ON l.id = v.livro_id WHERE l.dono_id = u.id) AS versoes,
  (SELECT substr(MAX(l.atualizado_em), 1, 16) FROM livros l WHERE l.dono_id = u.id) AS mexeu
  FROM usuarios u ORDER BY u.criado_em`;
const saida = execFileSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "lunar", "--remote", "--json", "--command", consulta], { encoding: "utf8", cwd: raiz, stdio: ["ignore", "pipe", "ignore"] });
console.table(JSON.parse(saida.slice(saida.indexOf("[")))[0].results);
console.log("Horários em UTC (Brasília é 3 horas a menos).");
