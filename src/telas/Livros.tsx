import { useCallback, useEffect, useRef, useState } from "react";
import { faseDaEtapa } from "../../compartilhado/jornada.ts";
import type { Dados, LivroNaLista, PedidoDeSenha } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { Pedidos } from "./Pedidos.tsx";
import { useAviso } from "../lib/aviso.tsx";
import { abrirExemplo, comecarLivro } from "../lib/comecarLivro.ts";
import { baixarCopia, trazerCopia } from "../lib/copia.ts";
import { esvaziar, haPendentes } from "../lib/fila.ts";
import { adiantarTexto, guardarLista, listaGuardada, livrosGuardados } from "../lib/guardados.ts";
import { jaViu, lerRascunho } from "../lib/primeiraVez.ts";
import { caminho, ir } from "../lib/rota.ts";
import { useSessao } from "../lib/sessao.ts";
import { Arte, Estrelas, Mar, Tomo, capaDe } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { Lua, LuaViva } from "../pecas/LuaViva.tsx";
import { CHEIA, Campo, Confirmar, Janela, Mais, palavras, quantas, useOcupado } from "../pecas/pecas.tsx";
import type { Opcao } from "../pecas/pecas.tsx";
import { Assinatura } from "../pecas/Assinatura.tsx";
import { Topo } from "../pecas/Topo.tsx";

const emDestaque = (livros: LivroNaLista[]) => livros.find((l) => l.autor !== "Livro de exemplo") ?? livros[0];
const entradaDe = (l: LivroNaLista): [string, string?] => (l.ultimo_capitulo ? ["escrever", l.ultimo_capitulo] : [lerRascunho(l.id) ? "comecar" : "enredo"]);
const ASTRO = { width: 440, left: "max(18px, calc(50vw - 622px))", top: 92 };

export function Livros() {
  const { modo, conta, cuida } = useSessao();
  const [pedidos, setPedidos] = useState<PedidoDeSenha[]>([]);
  const [verPedidos, setVerPedidos] = useState(false);
  const lerPedidos = useCallback(async () => setPedidos(await pedir<PedidoDeSenha[]>("GET", "/pedidos-de-senha")), []);
  useEffect(() => {
    if (cuida) void lerPedidos().catch(() => {});
  }, [cuida, lerPedidos]);
  const [livros, setLivros] = useState(listaGuardada);
  const [jaVeio] = useState(() => listaGuardada() !== null);
  const [detalhe, setDetalhe] = useState<Dados | null>(() => livrosGuardados.get(emDestaque(listaGuardada() ?? [])?.id ?? "") ?? null);
  const [falha, setFalha] = useState("");
  const [renomear, setRenomear] = useState<LivroNaLista | null>(null);
  const [apagar, setApagar] = useState<LivroNaLista | null>(null);
  const [titulo, setTitulo] = useState("");
  const [avisar, aviso] = useAviso();
  const [ocupado, fazer] = useOcupado();
  const arquivo = useRef<HTMLInputElement>(null);

  const ler = useCallback(async () => {
    try {
      if (haPendentes()) await esvaziar();
      const lidos = await pedir<LivroNaLista[]>("GET", "/livros");
      if (!lidos.length && !jaViu("apresentacao") && modo === "local") return location.replace("#/inicio");
      guardarLista(lidos);
      setLivros(lidos);
      setFalha("");
      const destaque = emDestaque(lidos);
      if (!destaque) return setDetalhe(null);
      if (destaque.ultimo_capitulo) void adiantarTexto(destaque.ultimo_capitulo).catch(() => {});
      const lido = await pedir<Dados>("GET", `/livros/${destaque.id}`);
      livrosGuardados.set(destaque.id, lido);
      setDetalhe(lido);
    } catch (erro) {
      setFalha((erro as Error).message);
    }
  }, [modo]);
  useEffect(() => void ler(), [ler]);

  const tentar = (acao: () => Promise<unknown>) => void fazer(() => acao().catch((erro: Error) => avisar(erro.message)));
  const recente = emDestaque(livros ?? []);
  const outros = (livros ?? []).filter((l) => l !== recente);
  const resumo = (l: LivroNaLista) => (l.capitulos ? `${quantas(l.capitulos, "capítulo", "capítulos")}, ${palavras(l.palavras).toLowerCase()}` : "Sem capítulos ainda");
  const opcoes = (l: LivroNaLista): Opcao[] => [
    { icone: "trama", nome: "Abrir enredo", fazer: () => ir(caminho(l.id, "enredo")) },
    { icone: "livro", nome: "Capa e PDF", fazer: () => ir(caminho(l.id, "pdf")) },
    { icone: "lapis", nome: "Renomear", fazer: () => (setTitulo(l.titulo), setRenomear(l)) },
    { icone: "baixar", nome: "Baixar cópia", fazer: () => tentar(async () => (await baixarCopia(l.id), avisar("Cópia na pasta de downloads."))) },
    { icone: "lixo", nome: "Apagar livro", fazer: () => setApagar(l) },
  ];
  const etapas = detalhe?.livro.id === recente?.id ? (detalhe?.etapas.filter((e) => !e.pulada) ?? []) : [];
  const parou = detalhe && etapas.find((e) => [0, 1, 2].includes(faseDaEtapa(e.id, detalhe)));

  return (
    <>
      <div className={jaVeio ? "ceu escuro" : "ceu escuro chega"} style={{ minHeight: recente || !livros ? 560 : "100vh" }}>
        <Estrelas /><LuaViva cheia={recente || !livros ? 1 : 0.12} inicio={jaVeio ? 1 : 0} className="astro" style={ASTRO} /><Mar altura="130px" />
        <Topo parte="livros" avisar={avisar} />
        {pedidos.length > 0 && <button type="button" className="b p" style={{ margin: "0 56px" }} onClick={() => setVerPedidos(true)}><Ic n="ajuda" />{quantas(pedidos.length, "pessoa pediu nova senha", "pessoas pediram nova senha")}</button>}
        {falha && <div className="destaque" style={{ display: "block" }}><div className="alerta" role="alert">{falha}</div><button type="button" className="b c" style={{ marginTop: 16 }} onClick={() => void ler()}>Tentar de novo</button></div>}
        {recente && (
          <section className="destaque">
            <Tomo livro={recente} />
            <div>
              <h1>{recente.titulo}</h1>
              <p className="info">{resumo(recente)}.{parou ? ` Você está em ${parou.nome}.` : ""}</p>
              <div className="luas12" style={{ minHeight: 32, flexWrap: "wrap" }} role="img" aria-label={detalhe ? `${etapas.filter((e) => faseDaEtapa(e.id, detalhe) === 3).length} de ${etapas.length} etapas prontas` : undefined}>{detalhe && etapas.map((e) => <Lua key={e.id} cheia={CHEIA[faseDaEtapa(e.id, detalhe)]} />)}</div>
              <div className="fila"><a className="b p g" href={caminho(recente.id, ...entradaDe(recente))}>{recente.ultimo_capitulo ? "Continuar escrevendo" : "Continuar"}<Ic n="seta" /></a><Mais lado="esq" rotulo="Mais opções do livro" classe="b c i g" opcoes={opcoes(recente)} /></div>
            </div>
          </section>
        )}
        {livros?.length === 0 && (
          <section className="destaque">
            <Tomo livro={capaDe("mar", "lilas", "Sua história", conta?.nome || "Seu nome")} />
            <div><h1>{conta?.nome ? `Boas-vindas, ${conta.nome.split(" ")[0]}` : "Seu primeiro livro começa aqui"}</h1><p className="info" style={{ maxWidth: "32em" }}>Basta a vontade de escrever. Quatro perguntas dão o primeiro passo, e nenhuma resposta é definitiva.</p>
              <div className="fila"><button type="button" className="b p g" disabled={ocupado} onClick={() => tentar(comecarLivro)}>Começar meu livro<Ic n="seta" /></button><button type="button" className="b c g" disabled={ocupado} onClick={() => tentar(abrirExemplo)}>Ver um exemplo</button><button type="button" className="b q" onClick={() => arquivo.current?.click()}><Ic n="subir" />Trazer um livro</button></div></div>
          </section>
        )}
      </div>
      {recente && (
        <section className="estante">
          <div className="fila pontas"><h2>Sua estante</h2><div className="fila"><button type="button" className="b q" disabled={ocupado} onClick={() => tentar(abrirExemplo)}><Ic n="livro" />Ver um exemplo</button><button type="button" className="b c" disabled={ocupado} onClick={() => arquivo.current?.click()}><Ic n="subir" />Trazer um livro</button></div></div>
          <div className="prateleira">
            <div className="vol novo"><button type="button" disabled={ocupado} onClick={() => tentar(comecarLivro)}><div className="arte"><Ic n="mais" /></div><strong>Novo livro</strong><small>Comece com quatro perguntas</small></button></div>
            {outros.map((l) => (
              <div key={l.id} className="vol"><a href={caminho(l.id, lerRascunho(l.id) ? "comecar" : l.palavras ? "capitulos" : "enredo")}><Arte livro={l} /><strong>{l.titulo}</strong><small>{l.autor === "Livro de exemplo" ? "Livro de exemplo" : resumo(l)}</small></a><div className="opcoes"><Mais rotulo={`Opções de ${l.titulo}`} opcoes={opcoes(l)} /></div></div>
            ))}
          </div>
        </section>
      )}
      {verPedidos && <Pedidos pedidos={pedidos} reler={lerPedidos} fechar={() => setVerPedidos(false)} />}
      <Assinatura />
      <input ref={arquivo} type="file" accept=".json" hidden aria-label="Arquivo do livro" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) tentar(async () => { avisar("Trazendo o livro…"); ir(caminho(await trazerCopia(f), "capitulos")); }); }} />
      {renomear && (
        <Janela titulo="Renomear livro" fechar={() => setRenomear(null)}>
          <form className="pilha" onSubmit={(e) => { e.preventDefault(); tentar(async () => { await pedir("PATCH", `/livros/${renomear.id}`, { titulo: titulo.trim() }); setRenomear(null); await ler(); }); }}>
            <Campo rotulo="Título" valor={titulo} mudar={setTitulo} limite={300} />
            <div className="fila"><button className="b p" disabled={!titulo.trim() || ocupado}>Salvar título</button><button type="button" className="b q" onClick={() => setRenomear(null)}>Cancelar</button></div>
          </form>
        </Janela>
      )}
      {apagar && <Confirmar titulo={`Apagar "${apagar.titulo}"?`} texto="O livro fica em Apagados por 30 dias. Até lá, você pode recuperar." acao="Apagar livro" fechar={() => setApagar(null)} sim={async () => { await pedir("DELETE", `/livros/${apagar.id}`).catch((erro: Error) => { avisar(erro.message); throw erro; }); await ler(); avisar("O livro foi para Apagados."); }} />}
      {aviso}
    </>
  );
}
