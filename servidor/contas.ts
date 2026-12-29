import { Buffer } from "node:buffer";
import type { Context, Hono } from "hono";
import type { Conta, Sessao } from "../compartilhado/tipos.ts";
import type { Banco, Linha } from "./banco.ts";
import { Recusa, agora, inserir, listar, novoId, sql, um } from "./banco.ts";
import { LIMITE_DA_CONTA, exigirEspacoNoBanco, medirEspaco } from "./espaco.ts";

const ITERACOES = 1_000;
const DIAS_DE_SESSAO = 90;
const HORAS_DO_LINK = 24;
const COOKIE = "lunar_sessao";
const CHAVE = /^[A-Za-z0-9+/]{43}=$/;
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

export type Online = { limiteDeContas: number; quemCuida?: string; espacoPorConta?: number; robo: { chave: string; confere: (resposta: string, ip: string) => Promise<boolean> } | null };

const aleatorio = (n: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (texto: string) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto))).toString("base64");
const daquiA = (ms: number) => new Date(Date.now() + ms).toISOString();

async function derivar(chave: string, sal: string, iteracoes: number): Promise<string> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), "PBKDF2", false, ["deriveBits"]);
  return Buffer.from(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(sal, "base64"), iterations: iteracoes }, material, 256)).toString("base64");
}

function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

async function proteger(chave: string) {
  const sal = aleatorio(16).toString("base64");
  return { sal, iteracoes: ITERACOES, senha_hash: await derivar(chave, sal, ITERACOES) };
}

async function confere(chave: string, usuario: Linha | undefined): Promise<boolean> {
  const calculado = await derivar(chave, String(usuario?.sal ?? "AAAAAAAAAAAAAAAAAAAAAA=="), Number(usuario?.iteracoes ?? ITERACOES));
  return usuario !== undefined && iguais(calculado, String(usuario.senha_hash));
}

const publica = (u: Linha): Conta => ({ id: String(u.id), nome: String(u.nome), email: String(u.email) });
const cookie = (valor: string, segundos: number) => `${COOKIE}=${valor}; Path=/; Max-Age=${segundos}; HttpOnly; Secure; SameSite=Strict`;
const tokenDe = (c: Context) => c.req.header("cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{40,60})(?:;|$)`))?.[1] ?? null;
const ipDe = (c: Context) => c.req.header("cf-connecting-ip") ?? "local";

async function contar(db: Banco, chave: string, minutos: number): Promise<number> {
  const inicio = new Date(Date.now() - minutos * 6e4).toISOString();
  const linha = await um<{ n: number }>(
    db,
    "INSERT INTO tentativas (chave, n, desde) VALUES (?, 1, ?) ON CONFLICT(chave) DO UPDATE SET n = CASE WHEN desde < ? THEN 1 ELSE n + 1 END, desde = CASE WHEN desde < ? THEN excluded.desde ELSE desde END RETURNING n",
    await sha256(chave), agora(), inicio, inicio,
  );
  return linha!.n;
}

async function limitar(db: Banco, chave: string, limite: number, minutos: number): Promise<void> {
  if ((await contar(db, chave, minutos)) > limite) throw new Recusa(minutos >= 60 ? "Tentativas demais. Tente de novo mais tarde." : `Tentativas demais. Espere ${minutos} minutos.`, 429);
}

const souQuemCuida = (online: Online, conta: { id: unknown } | null) => Boolean(online.quemCuida && conta && conta.id === online.quemCuida);

export async function sessaoOnline(db: Banco, c: Context, online: Online): Promise<Sessao> {
  const conta = await contaDaSessao(db, c);
  return { modo: "online", conta, robo: online.robo?.chave ?? null, cuida: souQuemCuida(online, conta) };
}

export async function contaDaSessao(db: Banco, c: Context): Promise<Conta | null> {
  const token = tokenDe(c);
  if (!token) return null;
  const usuario = await um(db, "SELECT u.id, u.nome, u.email FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ? AND s.expira_em > ?", await sha256(token), agora());
  return usuario ? publica(usuario) : null;
}

export async function limparContas(db: Banco): Promise<void> {
  await db.gravar([
    sql("DELETE FROM sessoes WHERE expira_em < ?", agora()),
    sql("DELETE FROM pedidos_de_senha WHERE criado_em < ?", daquiA(-7 * 864e5)),
    sql("DELETE FROM tentativas WHERE desde < ?", daquiA(-2 * 864e5)),
  ]);
}

export function rotasDeConta(app: Hono, db: Banco, online: Online): void {
  const corpo = async (c: Context) => {
    const dados = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (typeof dados !== "object" || dados === null) throw new Recusa("Pedido inválido.");
    const email = typeof dados.email === "string" ? dados.email.trim().toLowerCase() : "";
    const nome = typeof dados.nome === "string" ? dados.nome.trim().slice(0, 100) : "";
    const chave = (campo: string) => {
      const valor = dados[campo];
      if (typeof valor !== "string" || !CHAVE.test(valor)) throw new Recusa("Senha inválida.");
      return valor;
    };
    const exigirEmail = () => {
      if (email.length > 200 || !EMAIL.test(email)) throw new Recusa("Confira o e-mail.");
      return email;
    };
    const exigirNome = () => {
      if (!nome) throw new Recusa("Escreva seu nome.");
      return nome;
    };
    return { dados, chave, exigirEmail, exigirNome };
  };
  const exigirPessoa = async (c: Context, resposta: unknown) => {
    if (online.robo && !(typeof resposta === "string" && resposta && (await online.robo.confere(resposta, ipDe(c))))) throw new Recusa("Confirme que você não é um robô e tente de novo.", 403, true);
  };
  const abrirSessao = async (c: Context, usuario: string) => {
    const token = aleatorio(32).toString("base64url");
    await db.gravar([
      inserir("sessoes", { token_hash: await sha256(token), usuario_id: usuario, criada_em: agora(), expira_em: daquiA(DIAS_DE_SESSAO * 864e5) }),
      sql("UPDATE usuarios SET visto_em = ? WHERE id = ?", agora(), usuario),
    ]);
    c.header("set-cookie", cookie(token, DIAS_DE_SESSAO * 86400));
  };
  const logado = async (c: Context) => {
    const conta = await contaDaSessao(db, c);
    if (!conta) throw new Recusa("Entre na sua conta para continuar.", 401);
    return (await um(db, "SELECT * FROM usuarios WHERE id = ?", conta.id))!;
  };
  const exigirSenha = async (c: Context, usuario: Linha, chave: string) => {
    await limitar(db, `confirma:${usuario.id}`, 10, 15);
    if (!(await confere(chave, usuario))) throw new Recusa("A senha atual não confere.", 403);
  };

  app.post("/api/conta", async (c) => {
    const { dados, chave, exigirEmail, exigirNome } = await corpo(c);
    const [nome, email, senha] = [exigirNome(), exigirEmail(), chave("chave")];
    await limitar(db, `cria:${ipDe(c)}`, 20, 60);
    await exigirPessoa(c, dados.robo);
    exigirEspacoNoBanco(db);
    const total = await um<{ n: number; repetido: number }>(db, "SELECT COUNT(*) AS n, COALESCE(SUM(email = ?), 0) AS repetido FROM usuarios", email);
    if (total!.repetido) throw new Recusa("Já existe uma conta com esse e-mail. Use Entrar.", 409);
    if (total!.n >= online.limiteDeContas) throw new Recusa("As vagas deste período de teste acabaram.", 403);
    const id = novoId();
    try {
      await db.gravar([inserir("usuarios", { id, nome, email, ...(await proteger(senha)), criado_em: agora(), visto_em: agora() })]);
    } catch {
      throw new Recusa("Já existe uma conta com esse e-mail. Use Entrar.", 409);
    }
    await abrirSessao(c, id);
    return c.json({ id, nome, email }, 201);
  });

  app.post("/api/entrar", async (c) => {
    const { dados, chave, exigirEmail } = await corpo(c);
    const [email, senha] = [exigirEmail(), chave("chave")];
    await limitar(db, `entra:${email}:${ipDe(c)}`, 10, 15);
    if ((await contar(db, `entra:${email}`, 60)) > 30) await exigirPessoa(c, dados.robo);
    const usuario = await um(db, "SELECT * FROM usuarios WHERE email = ?", email);
    if (!(await confere(senha, usuario))) throw new Recusa("E-mail ou senha não conferem.", 403);
    await abrirSessao(c, String(usuario!.id));
    return c.json(publica(usuario!));
  });

  app.post("/api/sair", async (c) => {
    const token = tokenDe(c);
    if (token) await db.gravar([sql("DELETE FROM sessoes WHERE token_hash = ?", await sha256(token))]);
    c.header("set-cookie", cookie("", 0));
    return c.json({ ok: true });
  });

  app.get("/api/conta", async (c) => {
    const usuario = await logado(c);
    const { n } = (await um<{ n: number }>(db, "SELECT COUNT(*) AS n FROM sessoes WHERE usuario_id = ? AND expira_em > ?", usuario.id, agora()))!;
    return c.json({ ...publica(usuario), aparelhos: n, espaco: await medirEspaco(db, String(usuario.id)), limite: online.espacoPorConta ?? LIMITE_DA_CONTA });
  });

  app.patch("/api/conta", async (c) => {
    const usuario = await logado(c);
    const { dados, chave, exigirEmail, exigirNome } = await corpo(c);
    const [nome, email] = [exigirNome(), exigirEmail()];
    if (email === usuario.email) await db.gravar([sql("UPDATE usuarios SET nome = ? WHERE id = ?", nome, usuario.id)]);
    else {
      if (typeof dados.chave !== "string") throw new Recusa("Para trocar o e-mail, confirme sua senha.", 403);
      await exigirSenha(c, usuario, chave("chave"));
      const p = await proteger(chave("nova"));
      if (await um(db, "SELECT id FROM usuarios WHERE email = ?", email)) throw new Recusa("Esse e-mail já está em outra conta.", 409);
      await db.gravar([sql("UPDATE usuarios SET nome = ?, email = ?, senha_hash = ?, sal = ?, iteracoes = ? WHERE id = ?", nome, email, p.senha_hash, p.sal, p.iteracoes, usuario.id)]);
    }
    return c.json({ id: usuario.id, nome, email });
  });

  const sairDosOutros = async (c: Context, usuario: string) => sql("DELETE FROM sessoes WHERE usuario_id = ? AND token_hash <> ?", usuario, await sha256(tokenDe(c) ?? ""));

  app.post("/api/conta/senha", async (c) => {
    const usuario = await logado(c);
    const { chave } = await corpo(c);
    await exigirSenha(c, usuario, chave("chave"));
    const p = await proteger(chave("nova"));
    await db.gravar([sql("UPDATE usuarios SET senha_hash = ?, sal = ?, iteracoes = ? WHERE id = ?", p.senha_hash, p.sal, p.iteracoes, usuario.id), await sairDosOutros(c, String(usuario.id))]);
    return c.json({ ok: true });
  });

  app.post("/api/conta/sair-dos-outros", async (c) => {
    const usuario = await logado(c);
    await db.gravar([await sairDosOutros(c, String(usuario.id))]);
    return c.json({ ok: true });
  });

  app.post("/api/conta/apagar", async (c) => {
    const usuario = await logado(c);
    const { chave } = await corpo(c);
    await exigirSenha(c, usuario, chave("chave"));
    await db.gravar([sql("DELETE FROM livros WHERE dono_id = ?", usuario.id), sql("DELETE FROM usuarios WHERE id = ?", usuario.id)]);
    c.header("set-cookie", cookie("", 0));
    return c.json({ ok: true });
  });

  app.post("/api/esqueci", async (c) => {
    const { exigirEmail } = await corpo(c);
    const email = exigirEmail();
    await limitar(db, `esqueci:${ipDe(c)}`, 6, 60);
    await db.gravar([
      sql("DELETE FROM pedidos_de_senha WHERE token_hash IS NULL AND usuario_id IN (SELECT id FROM usuarios WHERE email = ?)", email),
      sql("INSERT INTO pedidos_de_senha (id, usuario_id, criado_em) SELECT ?, id, ? FROM usuarios WHERE email = ?", novoId(), agora(), email),
    ]);
    return c.json({ ok: true });
  });

  const cuidar = async (c: Context) => {
    if (!souQuemCuida(online, await contaDaSessao(db, c))) throw new Recusa("Pedido inválido.", 404);
  };
  app.get("/api/pedidos-de-senha", async (c) => {
    await cuidar(c);
    return c.json(await listar(db, "SELECT p.id, u.nome, u.email, p.criado_em, p.token_hash IS NOT NULL AS com_link FROM pedidos_de_senha p JOIN usuarios u ON u.id = p.usuario_id WHERE p.expira_em IS NULL OR p.expira_em > ? ORDER BY p.criado_em DESC", agora()));
  });
  app.post("/api/pedidos-de-senha/:id/link", async (c) => {
    await cuidar(c);
    const { token, token_hash, expira_em } = await criarLinkDeSenha();
    const [mudou] = await db.gravar([sql("UPDATE pedidos_de_senha SET token_hash = ?, expira_em = ? WHERE id = ?", token_hash, expira_em, c.req.param("id"))]);
    if (!mudou) throw new Recusa("Este pedido não existe mais.", 404);
    return c.json({ token });
  });
  app.delete("/api/pedidos-de-senha/:id", async (c) => {
    await cuidar(c);
    await db.gravar([sql("DELETE FROM pedidos_de_senha WHERE id = ?", c.req.param("id"))]);
    return c.json({ ok: true });
  });

  const pedidoDoToken = async (token: string) => {
    const pedido = await um(db, "SELECT p.id, p.usuario_id, u.email FROM pedidos_de_senha p JOIN usuarios u ON u.id = p.usuario_id WHERE p.token_hash = ? AND p.expira_em > ?", await sha256(token), agora());
    if (!pedido) throw new Recusa("Este link não vale mais. Peça outro em Esqueci a senha.", 404);
    return pedido;
  };
  app.post("/api/nova-senha/conferir", async (c) => {
    await limitar(db, `link:${ipDe(c)}`, 30, 60);
    const { dados } = await corpo(c);
    return c.json({ email: (await pedidoDoToken(String(dados.token))).email });
  });
  app.post("/api/nova-senha", async (c) => {
    await limitar(db, `link:${ipDe(c)}`, 30, 60);
    const { dados, chave } = await corpo(c);
    const pedido = await pedidoDoToken(String(dados.token));
    const p = await proteger(chave("chave"));
    const [usou] = await db.gravar([sql("DELETE FROM pedidos_de_senha WHERE id = ?", pedido.id)]);
    if (!usou) throw new Recusa("Este link não vale mais. Peça outro em Esqueci a senha.", 404);
    await db.gravar([
      sql("UPDATE usuarios SET senha_hash = ?, sal = ?, iteracoes = ? WHERE id = ?", p.senha_hash, p.sal, p.iteracoes, pedido.usuario_id),
      sql("DELETE FROM sessoes WHERE usuario_id = ?", pedido.usuario_id),
    ]);
    await abrirSessao(c, String(pedido.usuario_id));
    return c.json(publica((await um(db, "SELECT * FROM usuarios WHERE id = ?", pedido.usuario_id))!));
  });
}

export async function criarLinkDeSenha(): Promise<{ token: string; token_hash: string; expira_em: string }> {
  const token = aleatorio(32).toString("base64url");
  return { token, token_hash: await sha256(token), expira_em: daquiA(HORAS_DO_LINK * 36e5) };
}
