import { EditorContent, Extension, textInputRule, useEditor, useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import { preencher } from "../../compartilhado/jornada.ts";
import { contarPalavras, lerDocumento, textoPuro } from "../../compartilhado/texto.ts";
import type { No } from "../../compartilhado/texto.ts";
import { CAMPOS_DO_PERSONAGEM } from "../../compartilhado/tipos.ts";
import type { Capitulo, Lugar, Personagem, Versao } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { atualizarBase, esvaziar, pendenteDe, salvar } from "../lib/fila.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho } from "../lib/rota.ts";
import { Etiquetas, Janela, Nome, Situacao, nomeDoCapitulo, palavras } from "../pecas/pecas.tsx";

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
        await esvaziar();
        const capitulo = await pedir<Carregado>("GET", `/capitulos/${id}`);
        const pendente = pendenteDe(`/capitulos/${id}/texto`)?.corpo.texto;
        if (vivo) setCarregado({ texto: typeof pendente === "string" ? pendente : capitulo.texto, revisao: capitulo.revisao });
      } catch (motivo) {
        if (vivo) setErro((motivo as Error).message);
      }
    })();
    return () => void (vivo = false);
  }, [id]);
  const capitulo = dados.capitulos.find((c) => c.id === id);
  if (erro || !capitulo) return <main className="pagina"><p className="erro" role="alert">{erro || "Este capítulo não existe mais."}</p><a className="segundo inicio" href={caminho(dados.livro.id, "capitulos")}>Ver os capítulos</a></main>;
  if (!carregado) return <p className="carregando">Abrindo o capítulo…</p>;
  return <Folha capitulo={capitulo} inicial={carregado} />;
}

function Folha({ capitulo, inicial }: { capitulo: Capitulo; inicial: Carregado }) {
  const { dados, mudar, recarregar, avisar } = useLivro();
  const [versoes, setVersoes] = useState(false);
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
    <div className="escrita">
      <main>
        <div className="barra">
          <a href={caminho(dados.livro.id, "capitulos")} style={{ fontWeight: 700 }}>Capítulos</a>
          <div role="group" aria-label="Formatação" className="fila" style={{ gap: 6 }}>
            <button type="button" className="ferramenta" aria-label="Negrito" aria-pressed={estado.negrito} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()} style={{ font: "800 20px var(--livro)" }}>N</button>
            <button type="button" className="ferramenta" aria-label="Itálico" aria-pressed={estado.italico} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()} style={{ font: "italic 400 20px var(--livro)" }}>I</button>
            <button type="button" className="ferramenta" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().setHorizontalRule().run()}>Separar cena</button>
          </div>
          <div className="fila" style={{ marginLeft: "auto" }}><span className="suave">{palavras(estado.palavras)}</span><Situacao /></div>
        </div>
        <article className={estado.vazio ? "folha nova" : "folha"}>
          <Nome rotulo="Título do capítulo" valor={capitulo.titulo} exemplo="Título do capítulo" mudar={(titulo) => mudar("capitulos", capitulo.id, { titulo })} />
          <EditorContent editor={editor} />
        </article>
      </main>
      <Consulta capitulo={capitulo} abrirVersoes={() => setVersoes(true)} />
      {versoes && <Versoes capitulo={capitulo} fechar={() => setVersoes(false)} usar={(texto) => trocar(editor, texto, guardar)} />}
    </div>
  );
}

function trocar(editor: Editor, texto: string, guardar: { current: boolean }) {
  guardar.current = true;
  editor.chain().setContent(lerDocumento(texto), { emitUpdate: true }).focus("end").run();
}

const textoDoPersonagem = (p: Personagem) => CAMPOS_DO_PERSONAGEM.filter(([c]) => p[c].trim()).map(([c, rotulo]) => <p key={c}><b>{rotulo}</b><br /><span className="escrito" style={{ fontSize: 19 }}>{p[c]}</span></p>);

function FichaDePessoa({ p }: { p: Personagem }) {
  const { dados } = useLivro();
  const relacoes = dados.relacoes.flatMap((r) => {
    if (r.a_id !== p.id && r.b_id !== p.id) return [];
    const outro = dados.personagens.find((x) => x.id === (r.a_id === p.id ? r.b_id : r.a_id));
    return outro ? [`${outro.nome}${(r.a_id === p.id ? r.b_e : r.a_e) ? `: ${r.a_id === p.id ? r.b_e : r.a_e}` : ""}`] : [];
  });
  return (
    <details className="ficha"><summary>{p.nome}</summary>{textoDoPersonagem(p)}{relacoes.length > 0 && <p><b>Família e relações</b><br />{relacoes.join(", ")}</p>}<p><a href={caminho(dados.livro.id, "personagens", p.id)}>Abrir ficha</a></p></details>
  );
}

function FichaDeLugar({ l }: { l: Lugar }) {
  const { dados } = useLivro();
  return <details className="ficha"><summary>{l.nome}</summary>{l.descricao.trim() && <p className="escrito" style={{ fontSize: 19 }}>{l.descricao}</p>}<p><a href={caminho(dados.livro.id, "lugares", l.id)}>Abrir lugar</a></p></details>;
}

function Consulta({ capitulo, abrirVersoes }: { capitulo: Capitulo; abrirVersoes: () => void }) {
  const { dados, ligar, mudar } = useLivro();
  const [aba, setAba] = useState<"capitulo" | "livro">("capitulo");
  const livro = dados.livro.id;
  const ligadas = dados.capitulo_etapa.filter((l) => l.capitulo_id === capitulo.id).map((l) => l.etapa_id);
  const etapas = dados.etapas.filter((e) => ligadas.includes(e.id));
  const pessoas = dados.personagens.filter((p) => dados.etapa_personagem.some((l) => l.personagem_id === p.id && ligadas.includes(l.etapa_id)));
  const lugares = dados.lugares.filter((p) => dados.etapa_lugar.some((l) => l.lugar_id === p.id && ligadas.includes(l.etapa_id)));
  return (
    <aside className="consulta">
      <div role="group" aria-label="Consulta" className="abas">
        <button type="button" aria-pressed={aba === "capitulo"} onClick={() => setAba("capitulo")}>Deste capítulo</button>
        <button type="button" aria-pressed={aba === "livro"} onClick={() => setAba("livro")}>Livro todo</button>
      </div>
      {aba === "capitulo" ? (
        <>
          {etapas.map((e) => (
            <section key={e.id} className="pilha junto">
              <h2>{e.nome}</h2>
              {dados.perguntas.filter((p) => p.etapa_id === e.id).map((p) => <div key={p.id}><h3>{preencher(p.texto, dados)}</h3><p className={p.resposta.trim() ? "escrito" : "suave"} style={{ fontSize: 19 }}>{p.resposta.trim() || "Ainda sem resposta"}</p></div>)}
              {e.notas.trim() && <div><h3>Notas</h3><p className="escrito" style={{ fontSize: 19 }}>{e.notas}</p></div>}
              <a href={caminho(livro, "enredo", e.id)}>Abrir no enredo</a>
            </section>
          ))}
          <Etiquetas titulo="Etapas deste capítulo" tipo="lugar" todos={dados.etapas} escolhidos={ligadas} endereco={(x) => caminho(livro, "enredo", x)} mudar={(ids) => void ligar("capitulo_etapa", capitulo.id, ids).catch(() => {})} />
          {pessoas.length > 0 && <section className="pilha junto"><h2>Quem está na cena</h2>{pessoas.map((p) => <FichaDePessoa key={p.id} p={p} />)}</section>}
          {lugares.length > 0 && <section className="pilha junto"><h2>Onde acontece</h2>{lugares.map((l) => <FichaDeLugar key={l.id} l={l} />)}</section>}
        </>
      ) : (
        <>
          <section className="pilha junto"><h2>Personagens</h2>{dados.personagens.map((p) => <FichaDePessoa key={p.id} p={p} />)}{!dados.personagens.length && <p className="suave">Nenhum personagem criado ainda</p>}</section>
          <section className="pilha junto"><h2>Lugares</h2>{dados.lugares.map((l) => <FichaDeLugar key={l.id} l={l} />)}{!dados.lugares.length && <p className="suave">Nenhum lugar criado ainda</p>}</section>
        </>
      )}
      <div className="pilha junto" style={{ paddingTop: 16, borderTop: "1px solid #C3D0CE" }}>
        <label className="opcao"><input type="checkbox" checked={Boolean(capitulo.pronto)} onChange={(e) => mudar("capitulos", capitulo.id, { pronto: e.target.checked ? 1 : 0 })} /><b>Capítulo pronto</b></label>
        <button type="button" className="simples inicio" onClick={abrirVersoes}>Versões anteriores</button>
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
      {erro && <p className="erro" role="alert">{erro}</p>}
      {lista?.length === 0 && <p>Ainda não há versões anteriores. A Lunar guarda uma enquanto você escreve, e sempre que o texto encolhe muito.</p>}
      {aberta ? (
        <>
          <div className="escrito" tabIndex={0} style={{ maxHeight: "46vh", overflowY: "auto", padding: 20, background: "var(--nevoa)", borderRadius: 4 }}>{textoPuro(lerDocumento(aberta.texto))}</div>
          <p className="texto2">O texto de agora também fica guardado nas versões.</p>
          <div className="fila"><button type="button" className="principal" onClick={() => (usar(aberta.texto), fechar())}>Voltar para esta versão</button><button type="button" className="segundo" onClick={() => setAberta(null)}>Ver outras</button></div>
        </>
      ) : (
        <>
          {lista && lista.length > 0 && <ul className="linhas">{lista.map((v) => <li key={v.id}><span className="cresce"><b>{new Date(v.criado_em).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" })}</b><br /><span className="suave">{palavras(v.palavras)}</span></span><button type="button" className="segundo" onClick={() => tentar(async () => setAberta(await pedir("GET", `/versoes/${v.id}`)))}>Ler</button></li>)}</ul>}
          <button type="button" className="segundo inicio" onClick={fechar}>Fechar</button>
        </>
      )}
    </Janela>
  );
}
