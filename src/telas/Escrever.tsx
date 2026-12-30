import { EditorContent, Extension, textInputRule, useEditor, useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import { faseDaEtapa, preencher } from "../../compartilhado/jornada.ts";
import { contarPalavras, lerDocumento, textoPuro } from "../../compartilhado/texto.ts";
import type { No } from "../../compartilhado/texto.ts";
import { CAMPOS_DO_PERSONAGEM } from "../../compartilhado/tipos.ts";
import type { Capitulo, Lugar, Personagem, Versao } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { atualizarBase, esvaziar, pendenteDe, salvar } from "../lib/fila.ts";
import { lerTexto } from "../lib/guardados.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho } from "../lib/rota.ts";
import { Rosto } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { Lua } from "../pecas/LuaViva.tsx";
import { CHEIA, Janela, Nome, Situacao, nomeDoCapitulo, palavras, resumir } from "../pecas/pecas.tsx";

const Travessao = Extension.create({ name: "travessao", addInputRules: () => [textInputRule({ find: /--$/, replace: "—" })] });
const EXTENSOES = [
  StarterKit.configure({ heading: false, blockquote: false, bulletList: false, orderedList: false, listItem: false, listKeymap: false, code: false, codeBlock: false, strike: false, underline: false, link: false }),
  Travessao,
];

type Carregado = { texto: string; revisao: number };

export function Escrever({ id }: { id: string }) {
  const { dados } = useLivro();
  const [carregado, setCarregado] = useState<Carregado | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const capitulo = await lerTexto(id);
        const pendente = pendenteDe(`/capitulos/${id}/texto`)?.corpo.texto;
        if (vivo) setCarregado({ texto: typeof pendente === "string" ? pendente : capitulo.texto, revisao: capitulo.revisao });
      } catch (motivo) {
        if (vivo) setErro((motivo as Error).message);
      }
    })();
    return () => void (vivo = false);
  }, [id]);
  const capitulo = dados.capitulos.find((c) => c.id === id);
  if (erro || !capitulo) return <main className="pagina"><p className="alerta" role="alert">{erro || "Este capítulo não existe mais."}</p><a className="b c inicio" href={caminho(dados.livro.id, "capitulos")}>Ver os capítulos</a></main>;
  if (!carregado) return <div className="mesa" role="status" aria-label="Abrindo o capítulo" />;
  return <Folha capitulo={capitulo} inicial={carregado} />;
}

function Folha({ capitulo, inicial }: { capitulo: Capitulo; inicial: Carregado }) {
  const { dados, mudar, recarregar, avisar } = useLivro();
  const [versoes, setVersoes] = useState(false);
  const [foco, setFoco] = useState(false);
  const [historia, setHistoria] = useState(false);
  useEffect(() => {
    if (!historia) return;
    const sair = (e: KeyboardEvent) => e.key === "Escape" && setHistoria(false);
    window.addEventListener("keydown", sair);
    return () => window.removeEventListener("keydown", sair);
  }, [historia]);
  const revisao = useRef(inicial.revisao);
  const guardar = useRef(false);
  const endereco = `/capitulos/${capitulo.id}/texto`;

  const editor = useEditor({
    extensions: EXTENSOES,
    content: lerDocumento(inicial.texto),
    autofocus: "end",
    editorProps: { attributes: { "aria-label": "Texto do capítulo", spellcheck: "true", lang: "pt-BR", role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: e }) => {
      const corpo: Record<string, unknown> = { texto: JSON.stringify(e.getJSON()), base: revisao.current };
      if (guardar.current) corpo.guardar = true;
      guardar.current = false;
      salvar("PUT", endereco, corpo, (r: { revisao: number; conflito: boolean }) => {
        revisao.current = r.revisao;
        atualizarBase(endereco, r.revisao);
        if (r.conflito) avisar("Este capítulo também foi mudado em outra janela. O texto de lá ficou guardado em Versões.");
      });
    },
  });
  const estado = useEditorState({ editor, selector: ({ editor: e }) => ({ negrito: e.isActive("bold"), italico: e.isActive("italic"), vazio: e.isEmpty, palavras: contarPalavras(e.getJSON() as No) }) });

  useEffect(() => {
    const atalho = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void esvaziar();
      }
    };
    window.addEventListener("keydown", atalho);
    return () => {
      window.removeEventListener("keydown", atalho);
      void recarregar().catch(() => {});
    };
  }, [recarregar]);

  return (
    <div className={`mesa${foco ? " foco" : ""}${historia ? " historia" : ""}`}>
      <main>
        <div className="regua">
          <a className="b q" href={caminho(dados.livro.id, "capitulos")}><Ic n="volta" />Capítulos</a>
          <div role="group" aria-label="Formatação" className="meio">
            <button type="button" className="b q" aria-label="Negrito" aria-pressed={estado.negrito} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()} style={{ font: "750 17px var(--serif)" }}>N</button>
            <button type="button" className="b q" aria-label="Itálico" aria-pressed={estado.italico} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()} style={{ font: "italic 600 19px Georgia, serif" }}>I</button>
            <button type="button" className="b q" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().setHorizontalRule().run()}>Separar cena</button>
          </div>
          <span className="suave" style={{ whiteSpace: "nowrap" }}>{palavras(estado.palavras)}</span><Situacao />
          <button type="button" className="b c ver-historia" aria-expanded={historia} onClick={() => setHistoria(true)}><Ic n="trama" />História</button>
          <button type="button" className="b q i" aria-pressed={foco} aria-label="Modo foco" title="Modo foco" onClick={() => setFoco(!foco)}><Ic n="foco" /></button>
        </div>
        <article className={estado.vazio ? "folha-escrita nova" : "folha-escrita"}>
          <Nome rotulo="Título do capítulo" valor={capitulo.titulo} exemplo="Título do capítulo" mudar={(titulo) => mudar("capitulos", capitulo.id, { titulo })} />
          <EditorContent editor={editor} />
        </article>
      </main>
      <div className="veu" onClick={() => setHistoria(false)} />
      <Consulta capitulo={capitulo} abrirVersoes={() => setVersoes(true)} fechar={() => setHistoria(false)} />
      {versoes && <Versoes capitulo={capitulo} fechar={() => setVersoes(false)} usar={(texto) => trocar(editor, texto, guardar)} />}
    </div>
  );
}

function trocar(editor: Editor, texto: string, guardar: { current: boolean }) {
  guardar.current = true;
  editor.chain().setContent(lerDocumento(texto), { emitUpdate: true }).focus("end").run();
}

function FichaDePessoa({ p }: { p: Personagem }) {
  const { dados } = useLivro();
  const relacoes = dados.relacoes.flatMap((r) => {
    if (r.a_id !== p.id && r.b_id !== p.id) return [];
    const outro = dados.personagens.find((x) => x.id === (r.a_id === p.id ? r.b_id : r.a_id));
    const laco = r.a_id === p.id ? r.b_e : r.a_e;
    return outro ? [laco ? `${outro.nome}, ${laco}` : outro.nome] : [];
  });
  return (
    <details>
      <summary className="quem"><Rosto pessoa={p} /><span><b>{p.nome}</b><small>{resumir(p.quer || p.quem, 46)}</small></span></summary>
      {CAMPOS_DO_PERSONAGEM.filter(([c]) => p[c].trim()).map(([c, rotulo]) => <p key={c}><b>{rotulo}</b><br />{p[c]}</p>)}
      {relacoes.length > 0 && <p><b>Família e relações</b><br />{relacoes.join("; ")}</p>}
      <a className="b q" style={{ marginLeft: -16 }} href={caminho(dados.livro.id, "personagens", p.id)}>Abrir ficha<Ic n="seta" /></a>
    </details>
  );
}

function FichaDeLugar({ l }: { l: Lugar }) {
  const { dados } = useLivro();
  return (
    <details>
      <summary className="quem"><span className="miniatura"><Ic n="lugar" /></span><span><b>{l.nome}</b><small>{resumir(l.descricao, 46)}</small></span></summary>
      {l.descricao.trim() && <p>{l.descricao}</p>}
      <a className="b q" style={{ marginLeft: -16 }} href={caminho(dados.livro.id, "lugares", l.id)}>Abrir lugar<Ic n="seta" /></a>
    </details>
  );
}

function Consulta({ capitulo, abrirVersoes, fechar }: { capitulo: Capitulo; abrirVersoes: () => void; fechar: () => void }) {
  const { dados, ligar, mudar } = useLivro();
  const [tudo, setTudo] = useState(false);
  const ligadas = dados.capitulo_etapa.filter((l) => l.capitulo_id === capitulo.id).map((l) => l.etapa_id);
  const etapas = dados.etapas.filter((e) => ligadas.includes(e.id));
  const livres = dados.etapas.filter((e) => !ligadas.includes(e.id));
  const pessoas = tudo ? dados.personagens : dados.personagens.filter((p) => dados.etapa_personagem.some((l) => l.personagem_id === p.id && ligadas.includes(l.etapa_id)));
  const lugares = tudo ? dados.lugares : dados.lugares.filter((p) => dados.etapa_lugar.some((l) => l.lugar_id === p.id && ligadas.includes(l.etapa_id)));
  const trocar = (ids: string[]) => void ligar("capitulo_etapa", capitulo.id, ids).catch(() => {});
  return (
    <aside className="apoio" aria-label="Apoio à escrita">
      <div className="fechar-historia"><h2>História</h2><button type="button" className="b q i" aria-label="Voltar ao texto" onClick={fechar}><Ic n="fechar" /></button></div>
      <div role="group" aria-label="Mostrar" className="troca" style={{ background: "#E2EAE8" }}><button type="button" aria-pressed={!tudo} className={tudo ? "parte" : "parte ativa"} onClick={() => setTudo(false)}>Deste capítulo</button><button type="button" aria-pressed={tudo} className={tudo ? "parte ativa" : "parte"} onClick={() => setTudo(true)}>Livro todo</button></div>
      {!tudo && etapas.map((e) => (
        <section key={e.id} className="pilha" style={{ gap: 16 }}>
          <div className="etapa"><Lua cheia={CHEIA[faseDaEtapa(e.id, dados)]} /><h2><a href={caminho(dados.livro.id, "enredo", e.id)}>{e.nome}</a></h2><button type="button" className="b q i" style={{ marginLeft: "auto" }} aria-label={`Tirar ${e.nome} deste capítulo`} onClick={() => trocar(ligadas.filter((x) => x !== e.id))}><Ic n="fechar" /></button></div>
          {dados.perguntas.filter((p) => p.etapa_id === e.id).map((p) => <div key={p.id} className="nota"><h3>{preencher(p.texto, dados)}</h3>{p.resposta.trim() ? <p>{p.resposta}</p> : <span className="suave">Ainda sem resposta</span>}</div>)}
          {e.notas.trim() && <div className="nota"><h3>Notas</h3><p style={{ whiteSpace: "pre-line" }}>{e.notas}</p></div>}
        </section>
      ))}
      {!tudo && livres.length > 0 && <select aria-label="Ligar a uma etapa do enredo" value="" onChange={(e) => e.target.value && trocar([...ligadas, e.target.value])}><option value="">{etapas.length ? "Ligar a outra etapa" : "Ligar a uma etapa do enredo"}</option>{livres.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
      {(tudo || pessoas.length > 0) && <section><h3>{tudo ? "Personagens" : "Quem está na cena"}</h3>{pessoas.map((p) => <FichaDePessoa key={p.id} p={p} />)}{!pessoas.length && <span className="suave">Nenhum personagem criado ainda</span>}</section>}
      {(tudo || lugares.length > 0) && <section><h3>{tudo ? "Lugares" : "Onde acontece"}</h3>{lugares.map((l) => <FichaDeLugar key={l.id} l={l} />)}{!lugares.length && <span className="suave">Nenhum lugar criado ainda</span>}</section>}
      <div style={{ marginTop: "auto", paddingTop: 18, borderTop: "1.5px solid #D3DDDB" }}>
        <label className="opcao"><input type="checkbox" checked={Boolean(capitulo.pronto)} onChange={(e) => mudar("capitulos", capitulo.id, { pronto: e.target.checked ? 1 : 0 })} />Capítulo pronto</label>
        <button type="button" className="b q" style={{ marginLeft: -16 }} onClick={abrirVersoes}><Ic n="relogio" />Versões anteriores</button>
      </div>
    </aside>
  );
}

function Versoes({ capitulo, fechar, usar }: { capitulo: Capitulo; fechar: () => void; usar: (texto: string) => void }) {
  const { dados } = useLivro();
  const [lista, setLista] = useState<Versao[] | null>(null);
  const [aberta, setAberta] = useState<{ id: string; texto: string } | null>(null);
  const [erro, setErro] = useState("");
  const tentar = (acao: () => Promise<void>) => void acao().catch((motivo: Error) => setErro(motivo.message));
  useEffect(() => tentar(async () => {
    await esvaziar();
    setLista(await pedir<Versao[]>("GET", `/capitulos/${capitulo.id}/versoes`));
  }), [capitulo.id]);
  return (
    <Janela larga titulo={`Versões de ${nomeDoCapitulo(capitulo, dados.capitulos)}`} fechar={fechar}>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      {lista?.length === 0 && <p>Ainda não há versões anteriores. A Lunar guarda uma enquanto você escreve, e sempre que o texto encolhe muito.</p>}
      {aberta ? (
        <>
          <div className="corpo-longo" tabIndex={0}>{textoPuro(lerDocumento(aberta.texto))}</div>
          <p className="suave">O texto de agora também fica guardado nas versões.</p>
          <div className="fila"><button type="button" className="b p" onClick={() => (usar(aberta.texto), fechar())}>Voltar para esta versão</button><button type="button" className="b c" onClick={() => setAberta(null)}>Ver outras</button></div>
        </>
      ) : (
        <>
          {lista && lista.length > 0 && <ul className="linhas">{lista.map((v) => <li key={v.id}><span className="cresce"><b>{new Date(v.criado_em).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" })}</b><br /><span className="suave">{palavras(v.palavras)}</span></span><button type="button" className="b c" onClick={() => tentar(async () => setAberta(await pedir("GET", `/versoes/${v.id}`)))}>Ler</button></li>)}</ul>}
          <button type="button" className="b c inicio" onClick={fechar}>Fechar</button>
        </>
      )}
    </Janela>
  );
}
