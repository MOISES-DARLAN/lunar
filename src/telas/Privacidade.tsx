import { useSessao } from "../lib/sessao.ts";
import { Marca } from "../pecas/cena.tsx";

export function Privacidade() {
  const online = useSessao().modo === "online";
  return (
    <>
      <div style={{ background: "var(--noite)" }}><header className="barra-site escuro"><Marca /><button type="button" className="b c" onClick={() => (history.length > 1 ? history.back() : (location.hash = "#/"))}>Voltar</button></header></div>
      <main className="texto-longo">
        <h1>Seus textos são seus</h1>
        <p className="serif" style={{ fontSize: 23 }}>Esta página diz, sem rodeios, onde eles ficam e quem pode chegar até eles.</p>
        {online ? (
          <>
            <h2>O que a Lunar guarda</h2><p>Seu nome, seu e-mail, um código que confirma sua senha sem revelá-la e o que você cria: livros, fichas, imagens e versões dos capítulos. Para barrar abusos, guarda por até 2 dias um código embaralhado do endereço de internet usado para entrar.</p>
            <h2>Onde fica</h2><p>Em um banco de dados na Cloudflare, empresa que hospeda a Lunar. Enquanto não é salvo, o texto também fica no navegador que você está usando.</p>
            <h2>Quem pode ver</h2><p>Dentro da Lunar, só você. Quem administra a Lunar cuida do banco de dados e, por isso, tem acesso técnico ao que está nele. Esse acesso serve apenas para manter o serviço e resolver problemas.</p>
            <h2>O que a Lunar não faz</h2><p>Não vende dados, não mostra anúncios e não envia seus textos para nenhuma IA. No recurso Organizar com uma IA, quem copia e envia o pedido é você.</p>
            <h2>Como levar ou apagar</h2><p>Você pode baixar cada livro quando quiser. O que você apaga fica 30 dias em Apagados. Ao apagar a conta, tudo sai da Lunar na hora, e das cópias de segurança em até 30 dias.</p>
          </>
        ) : (
          <>
            <h2>Onde fica</h2><p>Só neste computador, na pasta dados da Lunar. Não há conta, e nenhum texto é enviado para a internet.</p>
            <h2>O que a Lunar não faz</h2><p>Não vende dados, não mostra anúncios e não envia seus textos para nenhuma IA. No recurso Organizar com uma IA, quem copia e envia o pedido é você.</p>
            <h2>Como se proteger</h2><p>A Lunar faz uma cópia por dia de escrita, no mesmo disco. Para se proteger de um defeito nele, baixe a cópia do livro e guarde em outro lugar.</p>
          </>
        )}
      </main>
    </>
  );
}
