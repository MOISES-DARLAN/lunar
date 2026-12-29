import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { criarApp } from "./app.ts";
import { Copias } from "./copias.ts";
import { limparApagados } from "./livros.ts";
import { naPasta } from "./pasta.ts";
import { abrirSqlite } from "./sqlite.ts";

const PORTA = Number(process.env.LUNAR_PORTA ?? 5180);
const PASTA = process.env.LUNAR_DADOS ?? fileURLToPath(new URL("../dados", import.meta.url));
const ENDERECO = `http://localhost:${PORTA}`;

function abrirNavegador() {
  if (process.argv.includes("--abrir")) spawn("cmd", ["/c", "start", "", ENDERECO], { detached: true, stdio: "ignore" }).unref();
}

const db = abrirSqlite(`${PASTA}/lunar.db`);
await limparApagados(db);
const app = criarApp({ db, arquivos: naPasta(PASTA), copias: new Copias(db, PASTA) });
app.use("/*", serveStatic({ root: fileURLToPath(new URL("../dist", import.meta.url)) }));

const servidor = serve({ fetch: app.fetch, port: PORTA, hostname: "127.0.0.1" }, () => {
  console.log(`\n  Artifex Lunar ligada em ${ENDERECO}\n\n  Deixe esta janela aberta enquanto escreve. Para desligar, feche a janela.\n`);
  abrirNavegador();
});
servidor.on("error", (erro: NodeJS.ErrnoException) => {
  if (erro.code !== "EADDRINUSE") throw erro;
  console.log("A Lunar já está ligada.");
  abrirNavegador();
  process.exit(0);
});

for (const sinal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(sinal, () => {
    db.fechar();
    process.exit(0);
  });
}
