import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Conta, LivroNaLista } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { useAviso } from "../lib/aviso.tsx";
import { baixarCopia } from "../lib/copia.ts";
import { ir } from "../lib/rota.ts";
import { chaveDaSenha, esquecerConta, mudarConta, useSessao } from "../lib/sessao.ts";
import { Ic } from "../pecas/icones.tsx";
import { Campo, Janela, Senha, quantas, useOcupado } from "../pecas/pecas.tsx";
import { Assinatura } from "../pecas/Assinatura.tsx";
import { Topo } from "../pecas/Topo.tsx";

const megas = (bytes: number) => bytes < 1e5 ? "Menos de 0,1 MB" : `${(bytes / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;

export function TelaDaConta() {
  const conta = useSessao().conta!;
  const [avisar, aviso] = useAviso();
  const [nome, setNome] = useState(conta.nome);
  const [email, setEmail] = useState(conta.email);
  const [confirma, setConfirma] = useState("");
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [aparelhos, setAparelhos] = useState(1);
  const [espaco, setEspaco] = useState<{ espaco: number; limite: number } | null>(null);
  const [fim, setFim] = useState(false);
  const [ocupado, fazer] = useOcupado();
  const trocouEmail = email.trim().toLowerCase() !== conta.email;
  const lerAparelhos = () => pedir<{ aparelhos: number; espaco: number; limite: number }>("GET", "/conta").then((r) => (setAparelhos(r.aparelhos), setEspaco(r)), () => {});
  useEffect(() => void lerAparelhos(), []);
  const tentar = (acao: () => Promise<string>) => fazer(async () => {
    try {
      avisar(await acao());
    } catch (erro) {
      avisar((erro as Error).message);
    }
  });
  const enviar = (acao: () => Promise<string>) => (e: FormEvent) => (e.preventDefault(), void tentar(acao));
  return (
    <>
      <div style={{ background: "var(--noite)" }}><Topo parte="conta" avisar={avisar} /></div>
      <main className="conta">
        <h1>Sua conta</h1>
        <form noValidate className="quadro" onSubmit={enviar(async () => {
          const chaves = trocouEmail ? { chave: await chaveDaSenha(conta.email, confirma), nova: await chaveDaSenha(email, confirma) } : {};
          mudarConta(await pedir<Conta>("PATCH", "/conta", { nome, email, ...chaves }));
          setConfirma("");
          return "Dados salvos.";
        })}>
          <h2>Seus dados</h2>
          <div className="duo"><Campo rotulo="Nome" valor={nome} mudar={setNome} limite={100} completar="name" /><Campo rotulo="E-mail" tipo="email" valor={email} mudar={setEmail} limite={200} completar="email" /></div>
          {trocouEmail && <Senha rotulo="Sua senha, para trocar o e-mail" valor={confirma} mudar={setConfirma} completar="current-password" />}
          <div><button className="b c" disabled={ocupado}>Salvar dados</button></div>
        </form>
        <form noValidate className="quadro" onSubmit={enviar(async () => {
          if (nova.length < 8) throw new Error("A nova senha precisa de pelo menos 8 caracteres.");
          await pedir("POST", "/conta/senha", { chave: await chaveDaSenha(conta.email, atual), nova: await chaveDaSenha(conta.email, nova) });
          setAtual("");
          setNova("");
          await lerAparelhos();
          return "Senha trocada. Os outros aparelhos saíram da conta.";
        })}>
          <h2>Senha</h2>
          <div className="duo"><Senha rotulo="Senha atual" valor={atual} mudar={setAtual} completar="current-password" /><Senha rotulo="Nova senha" valor={nova} mudar={setNova} dica="Pelo menos 8 caracteres" completar="new-password" /></div>
          <div><button className="b c" disabled={ocupado}>Trocar senha</button></div>
        </form>
        <section className="quadro linha"><div><h2>Aparelhos</h2><p>{aparelhos > 1 ? `Sua conta está aberta em ${aparelhos} aparelhos.` : "Sua conta está aberta só aqui."}</p></div>{aparelhos > 1 && <button type="button" className="b c" disabled={ocupado} onClick={() => void tentar(async () => { await pedir("POST", "/conta/sair-dos-outros", {}); await lerAparelhos(); return "Os outros aparelhos saíram da conta."; })}>Sair dos outros</button>}</section>
        {espaco && <section className="quadro"><div><h2>Espaço</h2><p>{megas(espaco.espaco)} de {megas(espaco.limite)} usados. Imagens pesam mais do que texto, e o que está em Apagados também conta.</p></div><meter className="espaco" min={0} max={espaco.limite} value={espaco.espaco} aria-label="Espaço usado" /></section>}
        <section className="quadro linha"><div><h2>Apagar a conta</h2><p>Remove seus dados e todos os seus livros. <a className="no-texto" href="#/privacidade">Como cuidamos dos seus textos</a></p></div><button type="button" className="b q" onClick={() => setFim(true)}><Ic n="lixo" />Apagar conta</button></section>
      </main>
      <Assinatura />
      {fim && <Fim conta={conta} fechar={() => setFim(false)} />}
      {aviso}
    </>
  );
}

function Fim({ conta, fechar }: { conta: Conta; fechar: () => void }) {
  const [livros, setLivros] = useState<LivroNaLista[]>([]);
  const [senha, setSenha] = useState("");
  const [recado, setRecado] = useState("");
  const [ocupado, fazer] = useOcupado();
  useEffect(() => void pedir<LivroNaLista[]>("GET", "/livros").then(setLivros, () => {}), []);
  const tentar = (acao: () => Promise<void>) => void fazer(() => acao().catch((erro: Error) => setRecado(erro.message)));
  return (
    <Janela titulo="Apagar sua conta?" fechar={fechar}>
      <p>{livros.length ? `${livros.length === 1 ? "Seu livro" : `Seus ${livros.length} livros`} e seus dados serão apagados agora, sem volta. Antes, você pode baixar tudo.` : "Seus dados serão apagados agora, sem volta."}</p>
      {livros.length > 0 && <button type="button" className="b c inicio" disabled={ocupado} onClick={() => tentar(async () => { for (const l of livros) await baixarCopia(l.id); setRecado(`${quantas(livros.length, "livro baixado", "livros baixados")}.`); })}><Ic n="baixar" />Baixar meus livros</button>}
      {recado && <p className="alerta" role="alert">{recado}</p>}
      <form noValidate className="pilha" onSubmit={(e) => { e.preventDefault(); tentar(async () => { await pedir("POST", "/conta/apagar", { chave: await chaveDaSenha(conta.email, senha) }); ir("#/inicio"); esquecerConta(); }); }}>
        <Senha rotulo="Senha para confirmar" valor={senha} mudar={setSenha} completar="current-password" />
        <div className="fila"><button className="b p" disabled={ocupado || !senha}>Apagar conta e livros</button><button type="button" className="b q" onClick={fechar}>Cancelar</button></div>
      </form>
    </Janela>
  );
}
