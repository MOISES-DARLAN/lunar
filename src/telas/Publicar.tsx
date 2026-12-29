import { useState } from "react";
import { nomeDoArquivo } from "../../compartilhado/nomes.ts";
import { DESENHO_DA_CAPA } from "../../compartilhado/pdf.ts";
import { pedir } from "../lib/api.ts";
import { baixar, exportarPDF } from "../lib/exportar.ts";
import { esvaziar } from "../lib/fila.ts";
import { enviarImagem } from "../lib/imagem.ts";
import { useLivro } from "../lib/livro.tsx";
import { Area, Campo, nomeDoCapitulo } from "../pecas/pecas.tsx";

export function Publicar() {
  const { dados, mudarLivro, avisar } = useLivro();
  const { livro } = dados;
  const comTexto = dados.capitulos.filter((c) => c.palavras > 0);
  const semTexto = dados.capitulos.length - comTexto.length;
  const [inteiro, setInteiro] = useState(true);
  const [capitulo, setCapitulo] = useState(comTexto[0]?.id ?? "");
  const [ocupado, setOcupado] = useState("");
  const [erro, setErro] = useState("");
  const mostrarTitulo = !livro.capa_id || Boolean(livro.titulo_na_capa);

  const fazer = async (nome: string, acao: () => Promise<void>) => {
    setOcupado(nome);
    setErro("");
    try {
      await acao();
    } catch (motivo) {
      setErro((motivo as Error).message);
    } finally {
      setOcupado("");
    }
  };

  return (
    <main>
      <section className="mostra" aria-label="Contracapa e capa">
        <div className="costas"><p style={{ font: "400 16px/1.4 var(--livro)", overflow: "hidden", whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{livro.sinopse}</p><div style={{ fontSize: 16, color: "#D5E3E4" }}>{livro.autor}</div></div>
        <div className="lombada" aria-hidden="true" />
        <div className="frente">
          {livro.capa_id ? <img src={`/api/imagens/${livro.capa_id}`} alt="Imagem da capa" /> : <img src={`data:image/svg+xml,${encodeURIComponent(DESENHO_DA_CAPA)}`} alt="" />}
          {mostrarTitulo && <div className={livro.capa_id ? "sobre" : undefined}><div className="nome">{livro.titulo}</div><div style={{ marginTop: 8 }}>{livro.autor}</div></div>}
        </div>
      </section>
      <div className="pagina">
        <h1>Capa e PDF</h1>
        <div className="colunas">
          <div className="pilha">
            <div className="duas"><div onBlur={() => !livro.titulo.trim() && mudarLivro({ titulo: "Livro sem título" })}><Campo rotulo="Título" valor={livro.titulo} mudar={(titulo) => mudarLivro({ titulo })} limite={300} /></div><Campo rotulo="Autor" valor={livro.autor} mudar={(autor) => mudarLivro({ autor })} exemplo="Nome que vai na capa" limite={200} /></div>
            <Area rotulo="Texto da contracapa" valor={livro.sinopse} mudar={(sinopse) => mudarLivro({ sinopse })} exemplo="O que faria alguém querer ler?" limite={1200} />
            <div className="pilha junto">
              <div className="fila">
                <label className="segundo" style={{ position: "relative", cursor: "pointer" }}>{ocupado === "imagem" ? "Guardando…" : livro.capa_id ? "Trocar imagem da capa" : "Escolher imagem da capa"}
                  <input type="file" accept="image/*" disabled={Boolean(ocupado)} style={{ position: "absolute", inset: 0, width: "100%", opacity: 0, cursor: "pointer" }} onChange={(e) => { const arquivo = e.target.files?.[0]; e.target.value = ""; if (arquivo) void fazer("imagem", async () => mudarLivro({ capa_id: await enviarImagem(livro.id, arquivo) })); }} />
                </label>
                {livro.capa_id && <button type="button" className="simples" onClick={() => mudarLivro({ capa_id: null })}>Tirar imagem</button>}
              </div>
              {livro.capa_id && <label className="opcao"><input type="checkbox" checked={Boolean(livro.titulo_na_capa)} onChange={(e) => mudarLivro({ titulo_na_capa: e.target.checked ? 1 : 0 })} />Mostrar título e autor sobre a imagem</label>}
            </div>
            <Area rotulo="Dedicatória" valor={livro.dedicatoria} mudar={(dedicatoria) => mudarLivro({ dedicatoria })} limite={1000} />
            <Area rotulo="Sobre o autor" valor={livro.sobre_autor} mudar={(sobre_autor) => mudarLivro({ sobre_autor })} limite={3000} />
          </div>
          <div className="pilha" style={{ gap: 14 }}>
            <h2>Exportar</h2>
            <fieldset style={{ margin: 0, padding: 0, border: 0 }}><legend className="suave" style={{ padding: 0 }}>O que vai no PDF</legend>
              <label className="opcao"><input type="radio" name="alcance" checked={inteiro} onChange={() => setInteiro(true)} />Livro inteiro</label>
              <label className="opcao"><input type="radio" name="alcance" checked={!inteiro} onChange={() => setInteiro(false)} />Só um capítulo</label>
            </fieldset>
            {!inteiro && comTexto.length > 0 && <select aria-label="Capítulo" value={capitulo} onChange={(e) => setCapitulo(e.target.value)}>{comTexto.map((c) => <option key={c.id} value={c.id}>{nomeDoCapitulo(c, dados.capitulos)}</option>)}</select>}
            <p className="texto2">{!comTexto.length ? "Escreva pelo menos um capítulo para exportar." : inteiro ? `Capa, sumário, capítulos com texto e contracapa, em 14 x 21 cm.${semTexto ? ` ${semTexto === 1 ? "1 capítulo sem texto fica" : `${semTexto} capítulos sem texto ficam`} de fora.` : ""}` : "Título e texto do capítulo, em 14 x 21 cm, sem capa."}</p>
            {erro && <p className="erro" role="alert">{erro}</p>}
            <button type="button" className="principal inicio" disabled={!comTexto.length || Boolean(ocupado)} onClick={() => void fazer("pdf", async () => { await exportarPDF(livro, inteiro ? null : capitulo); avisar("PDF pronto. Ele está na pasta de downloads do navegador."); })}>{ocupado === "pdf" ? "Montando o PDF…" : "Exportar PDF"}</button>
            <div className="pilha junto" style={{ marginTop: 16, paddingTop: 20, borderTop: "1px solid var(--linha)" }}>
              <h2>Cópia de segurança</h2>
              <p className="texto2">O livro inteiro em um arquivo, com fichas e imagens. Guarde fora deste computador.</p>
              <button type="button" className="segundo inicio" disabled={Boolean(ocupado)} onClick={() => void fazer("copia", async () => { await esvaziar(); baixar(new Blob([JSON.stringify(await pedir("GET", `/livros/${livro.id}/copia`))], { type: "application/json" }), `${nomeDoArquivo(livro.titulo)} ${new Date().toLocaleDateString("sv-SE")}.lunar.json`); })}>{ocupado === "copia" ? "Preparando…" : "Baixar cópia do livro"}</button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
