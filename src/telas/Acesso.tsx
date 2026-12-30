import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Conta } from "../../compartilhado/tipos.ts";
import { ErroApi, pedir } from "../lib/api.ts";
import { comecarLivro } from "../lib/comecarLivro.ts";
import { esvaziar, recuperarPendentes } from "../lib/fila.ts";
import { capaEscolhida } from "../lib/primeiraVez.ts";
import { ir, useRota } from "../lib/rota.ts";
import { assumirConta, chaveDaSenha, esquecerConta, useSessao } from "../lib/sessao.ts";
import { Porta, capaDe } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { LuaViva } from "../pecas/LuaViva.tsx";
import { Campo, Janela, Senha, useOcupado } from "../pecas/pecas.tsx";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MINIMO = 8;
const GIROS = [undefined, "rotateY(-17deg) rotateX(2deg)", "rotateY(-10deg)", "rotateY(-4deg) scale(1.06)"];
const ASTRO = { width: "min(44vw, 72vh)", left: "50%", top: "45%", translate: "-50% -50%" };
type Erros = { nome?: string; email?: string; senha?: string; geral?: string };

const Astro = ({ cheia }: { cheia: number }) => <LuaViva cheia={cheia} inicio={0} className="astro" style={ASTRO} />;
const Troca = ({ parte }: { parte: "criar" | "entrar" }) => <nav className="troca" aria-label="Acesso"><a href="#/criar" aria-current={parte === "criar" ? "page" : undefined}>Criar conta</a><a href="#/entrar" aria-current={parte === "entrar" ? "page" : undefined}>Entrar</a></nav>;
const Geral = ({ texto }: { texto?: string }) => (texto ? <p className="alerta" role="alert">{texto}</p> : null);

function useEnvio(conferir: () => Erros, enviar: () => Promise<void>) {
  const [erros, setErros] = useState<Erros>({});
  const [ocupado, fazer] = useOcupado();
  const aoEnviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (ocupado) return;
    const formulario = e.currentTarget;
    const achados = conferir();
    setErros(achados);
    if (Object.keys(achados).length) return void requestAnimationFrame(() => formulario.querySelector<HTMLElement>("[aria-invalid]")?.focus());
    void fazer(() => enviar().catch((motivo: Error) => setErros({ geral: motivo.message })));
  };
  return { erros, ocupado, aoEnviar };
}

type Verificacao = { resposta: string; mudar: (resposta: string) => void; vez: number; refazer: () => void };

function useVerificacao(): Verificacao {
  const [resposta, mudar] = useState("");
  const [vez, setVez] = useState(0);
  return { resposta, mudar, vez, refazer: () => (mudar(""), setVez((v) => v + 1)) };
}

function Robo({ chave, verificacao: { mudar, vez } }: { chave: string; verificacao: Verificacao }) {
  const alvo = useRef<HTMLDivElement>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let caixa: string | undefined;
    let vivo = true;
    const montar = () => {
      if (vivo && alvo.current) caixa = window.turnstile?.render(alvo.current, { sitekey: chave, language: "pt-br", theme: "light", size: "flexible", callback: mudar, "expired-callback": () => mudar("") });
    };
    if (window.turnstile) montar();
    else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.onload = montar;
      script.onerror = () => vivo && setFalhou(true);
      document.head.append(script);
    }
    return () => {
      vivo = false;
      if (caixa) window.turnstile?.remove(caixa);
    };
  }, [chave, mudar, vez]);
  return falhou ? <p className="alerta" role="alert">Não consegui carregar a verificação de segurança. Confira a conexão e recarregue a página.</p> : <div ref={alvo} className="estado-robo" />;
}

export function Criar() {
  const { robo } = useSessao();
  const capa = capaEscolhida();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const verificacao = useVerificacao();
  const { resposta } = verificacao;
  const feitos = [nome.trim(), EMAIL.test(email.trim()), senha.length >= MINIMO].filter(Boolean).length;
  const { erros, ocupado, aoEnviar } = useEnvio(
    () => ({ ...(nome.trim() ? {} : { nome: "Escreva seu nome." }), ...(EMAIL.test(email.trim()) ? {} : { email: "Confira o e-mail." }), ...(senha.length >= MINIMO ? {} : { senha: "A senha precisa de pelo menos 8 caracteres." }), ...(robo && !resposta ? { geral: "Espere a verificação de segurança terminar." } : {}) }),
    async () => {
      const chave = await chaveDaSenha(email, senha);
      const conta = await pedir<Conta>("POST", "/conta", { nome, email, chave, robo: resposta }).catch((erro: Error) => {
        verificacao.refazer();
        throw erro;
      });
      await comecarLivro().catch(() => ir("#/"));
      await assumirConta(conta);
    },
  );
  return (
    <Porta cheia={<Astro cheia={[0.08, 0.36, 0.68, 1][feitos]} />} giro={GIROS[feitos]} livro={capaDe(capa.capa_desenho, capa.capa_cor, capa.titulo.trim() || "Sua história", nome.trim() || "Seu nome")}>
      <form noValidate className="form" onSubmit={aoEnviar}>
        <Troca parte="criar" />
        <div><h1>Seu nome na capa</h1><p className="sub">Crie sua conta e comece o livro em poucos minutos.</p></div>
        <Geral texto={erros.geral} />
        <Campo rotulo="Seu nome" valor={nome} mudar={setNome} limite={100} erro={erros.nome} completar="name" />
        <Campo rotulo="E-mail" tipo="email" valor={email} mudar={setEmail} limite={200} erro={erros.email} completar="email" />
        <Senha rotulo="Senha" valor={senha} mudar={setSenha} dica="Pelo menos 8 caracteres" erro={erros.senha} completar="new-password" />
        {robo && <Robo chave={robo} verificacao={verificacao} />}
        <button className="b p g l" disabled={ocupado}>{ocupado ? "Criando…" : "Criar minha conta"}</button>
        <p className="suave" style={{ fontSize: 14.5 }}>Ao criar a conta, você concorda com a <a className="no-texto" href="#/privacidade">política de privacidade</a>.</p>
      </form>
    </Porta>
  );
}

const Livro = capaDe("mar", "lilas", "Sua história", "");

function useEntrada() {
  const { robo } = useSessao();
  const verificacao = useVerificacao();
  const [exige, setExige] = useState(false);
  const entrar = async (email: string, senha: string) => {
    if (exige && robo && !verificacao.resposta) throw new Error("Espere a verificação de segurança terminar.");
    try {
      return await pedir<Conta>("POST", "/entrar", { email, chave: await chaveDaSenha(email, senha), robo: verificacao.resposta });
    } catch (erro) {
      if (erro instanceof ErroApi && erro.robo) setExige(true);
      verificacao.refazer();
      throw erro;
    }
  };
  return { entrar, caixa: exige && robo ? <Robo chave={robo} verificacao={verificacao} /> : null };
}

export function Entrar() {
  const rota = useRota();
  const { entrar, caixa } = useEntrada();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const { erros, ocupado, aoEnviar } = useEnvio(
    () => ({ ...(EMAIL.test(email.trim()) ? {} : { email: "Confira o e-mail." }), ...(senha ? {} : { senha: "Escreva sua senha." }) }),
    async () => {
      const conta = await entrar(email, senha);
      if (!rota.livro) ir("#/");
      await assumirConta(conta);
    },
  );
  return (
    <Porta cheia={<Astro cheia={1} />} livro={Livro}>
      <form noValidate className="form" onSubmit={aoEnviar}>
        <Troca parte="entrar" />
        <div><h1>Sua história espera por você</h1><p className="sub">Entre e continue de onde parou.</p></div>
        <Geral texto={erros.geral} />
        <Campo rotulo="E-mail" tipo="email" valor={email} mudar={setEmail} erro={erros.email} completar="email" />
        <Senha rotulo="Senha" valor={senha} mudar={setSenha} erro={erros.senha} completar="current-password" />
        {caixa}
        <button className="b p g l" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
        <a className="b q l" href="#/esqueci">Esqueci a senha</a>
      </form>
    </Porta>
  );
}

export function Esqueci() {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const { erros, ocupado, aoEnviar } = useEnvio(() => (EMAIL.test(email.trim()) ? {} : { email: "Confira o e-mail." }), async () => {
    await pedir("POST", "/esqueci", { email });
    setEnviado(true);
  });
  let corpo: ReactNode = (
    <form noValidate className="form" onSubmit={aoEnviar}>
      <div><h1>Seus livros estão guardados</h1><p className="sub">Escreva o e-mail da sua conta. Uma pessoa da equipe vai mandar para ele um link de nova senha.</p></div>
      <Geral texto={erros.geral} />
      <Campo rotulo="E-mail" tipo="email" valor={email} mudar={setEmail} erro={erros.email} completar="email" />
      <button className="b p g l" disabled={ocupado}>Pedir nova senha</button>
      <a className="b q l" href="#/entrar"><Ic n="volta" />Voltar</a>
    </form>
  );
  if (enviado) corpo = <div className="form" role="status"><div><h1>Pedido recebido</h1><p className="sub">Se existir uma conta com esse e-mail, você vai receber nele um link de nova senha. O envio é feito por uma pessoa e pode levar até um dia.</p></div><a className="b p g l" href="#/entrar">Voltar para entrar</a></div>;
  return <Porta cheia={<Astro cheia={enviado ? 0.7 : 0.3} />} livro={Livro}>{corpo}</Porta>;
}

export function NovaSenha({ token }: { token: string }) {
  const [email, setEmail] = useState<string | null>(null);
  const [ruim, setRuim] = useState("");
  const [senha, setSenha] = useState("");
  useEffect(() => {
    pedir<{ email: string }>("POST", "/nova-senha/conferir", { token }).then((r) => setEmail(r.email), (erro: Error) => setRuim(erro.message));
  }, [token]);
  const { erros, ocupado, aoEnviar } = useEnvio(() => (senha.length >= MINIMO ? {} : { senha: "A senha precisa de pelo menos 8 caracteres." }), async () => {
    const conta = await pedir<Conta>("POST", "/nova-senha", { token, chave: await chaveDaSenha(email!, senha) });
    ir("#/");
    await assumirConta(conta);
  });
  return (
    <Porta cheia={<Astro cheia={0.7} />} livro={Livro}>
      {ruim ? <div className="form"><div><h1>Este link não abriu</h1><p className="sub">{ruim}</p></div><a className="b p g l" href="#/esqueci">Pedir outro link</a></div> : (
        <form noValidate className="form" onSubmit={aoEnviar}>
          <div><h1>Crie uma nova senha</h1><p className="sub">{email ? `Conta de ${email}` : "Conferindo o link…"}</p></div>
          <Geral texto={erros.geral} />
          <Senha rotulo="Nova senha" valor={senha} mudar={setSenha} dica="Pelo menos 8 caracteres" erro={erros.senha} completar="new-password" />
          <button className="b p g l" disabled={ocupado || !email}>Salvar e entrar</button>
        </form>
      )}
    </Porta>
  );
}

export function SessaoVenceu({ conta, fechar }: { conta: Conta; fechar: () => void }) {
  const [senha, setSenha] = useState("");
  const { entrar, caixa } = useEntrada();
  const { erros, ocupado, aoEnviar } = useEnvio(() => (senha ? {} : { senha: "Escreva sua senha." }), async () => {
    await entrar(conta.email, senha);
    fechar();
    await recuperarPendentes();
    await esvaziar();
  });
  return (
    <Janela titulo="Falta só entrar de novo">
      <p>Seu acesso venceu, mas o que você escreveu está guardado aqui e será salvo assim que você entrar.</p>
      <form noValidate className="pilha" onSubmit={aoEnviar}>
        <Geral texto={erros.geral} />
        <input type="email" value={conta.email} readOnly hidden autoComplete="username" />
        <Senha rotulo={`Senha de ${conta.email}`} valor={senha} mudar={setSenha} erro={erros.senha} completar="current-password" />
        {caixa}
        <div className="fila"><button className="b p" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar e salvar"}</button><button type="button" className="b q" onClick={() => (ir("#/entrar"), esquecerConta(), fechar())}>Usar outra conta</button></div>
      </form>
    </Janela>
  );
}
