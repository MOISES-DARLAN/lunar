import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { criarLinkDeSenha } from "../servidor/contas.ts";

const remoto = process.argv.includes("--nuvem");
const endereco = process.env.LUNAR_ENDERECO ?? (remoto ? "https://lunar.to-lascada.workers.dev" : "http://localhost:5186");
const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

function executar(comando: string): Record<string, string | null>[] {
  const saida = execFileSync(process.execPath, [wrangler, "d1", "execute", "lunar", remoto ? "--remote" : "--local", "--json", ...(process.env.LUNAR_NUVEM_LOCAL ? ["--persist-to", process.env.LUNAR_NUVEM_LOCAL] : []), "--command", comando], { encoding: "utf8", cwd: fileURLToPath(new URL("..", import.meta.url)), stdio: ["ignore", "pipe", "ignore"] });
  return JSON.parse(saida.slice(saida.indexOf("[")))[0].results;
}

const pedidos = executar("SELECT p.id, u.nome, u.email, p.criado_em FROM pedidos_de_senha p JOIN usuarios u ON u.id = p.usuario_id WHERE p.token_hash IS NULL ORDER BY p.criado_em");
if (!pedidos.length) console.log("Nenhum pedido de nova senha esperando.");
for (const pedido of pedidos) {
  const link = await criarLinkDeSenha();
  executar(`UPDATE pedidos_de_senha SET token_hash = '${link.token_hash}', expira_em = '${link.expira_em}' WHERE id = '${pedido.id}' AND token_hash IS NULL`);
  console.log(`\n${pedido.nome} <${pedido.email}>\n${endereco}/#/nova-senha/${link.token}\nVale por 24 horas e só funciona uma vez.`);
}
