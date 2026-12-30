import { useEffect, useState } from "react";
import type { Livro } from "../../compartilhado/tipos.ts";
import { baixarCopia } from "../lib/copia.ts";
import type { PDFPronto } from "../lib/exportar.ts";
import { baixar, exportarPDF, prepararPDF } from "../lib/exportar.ts";
import { paginaDoMapa } from "../lib/mapaDoLivro.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho } from "../lib/rota.ts";
import { Brilho, EscolhaDeCapa, Estrelas, Mar, Tomo } from "../pecas/cena.tsx";
import { Ic } from "../pecas/icones.tsx";
import { LuaViva } from "../pecas/LuaViva.tsx";
import { Area, Campo, EscolherImagem, Janela, Mais, nomeDoCapitulo, quantas, useOcupado } from "../pecas/pecas.tsx";

type Texto = { campo: "sinopse" | "dedicatoria" | "sobre_autor"; titulo: string; exemplo: string; limite: number };
const TEXTOS: Texto[] = [
  { campo: "sinopse", titulo: "Contracapa", exemplo: "O que faria alguém querer ler?", limite: 1200 },
  { campo: "dedicatoria", titulo: "Dedicatória", exemplo: "Para quem é este livro?", limite: 1000 },
  { campo: "sobre_autor", titulo: "Sobre o autor", exemplo: "Conte quem você é para quem chegou ao fim.", limite: 3000 },
];

export function Publicar() {
  const { dados, mudarLivro, avisar } = useLivro();
  const { livro } = dados;
  const comTexto = dados.capitulos.filter((c) => c.palavras > 0);
  const semTexto = dados.capitulos.length - comTexto.length;
  const [texto, setTexto] = useState<Texto | null>(null);
  const [avulso, setAvulso] = useState<string | null>(null);
  const [pronto, setPronto] = useState<PDFPronto | null>(null);
  const [mapa, setMapa] = useState(false);
  const [ocupado, fazer] = useOcupado();
  const tentar = (acao: () => Promise<void>) => void fazer(() => acao().catch((erro: Error) => avisar(erro.message)));
  const mudar = (campos: Partial<Livro>) => mudarLivro(campos);
  useEffect(() => void prepararPDF(), []);

  if (pronto) return (
    <main className="ceu escuro festa chega">
      <Estrelas /><Mar altura="38%" />
      <div><div className="vitrine" aria-hidden="true"><LuaViva cheia={1} inicio={0} className="astro" /><Tomo livro={livro} /></div>
        <h1>Seu livro existe</h1><p>{livro.titulo}{livro.autor.trim() ? `, por ${livro.autor}` : ""}. {quantas(pronto.paginas, "página", "páginas")}, 14 x 21 cm.</p>
        <div className="fila"><button type="button" className="b p g" onClick={() => (baixar(pronto.arquivo, pronto.nome), avisar("O PDF está na pasta de downloads."))}><Ic n="baixar" />Baixar PDF</button><button type="button" className="b c g" onClick={() => setPronto(null)}>Voltar para a capa</button></div></div>
    </main>
  );
  return (
    <div className="oficina">
      <div className="ceu escuro chega"><Estrelas /><LuaViva cheia={1} inicio={0.4} className="astro" style={{ width: "min(44vw, 74vh)", left: "50%", top: "45%", translate: "-50% -50%" }} /><Mar /><Brilho largura={220} /><a className="b q" style={{ position: "absolute", left: 26, top: 24, zIndex: 3 }} href={caminho(livro.id, "capitulos")}><Ic n="volta" />Voltar ao livro</a><div className="palco" aria-hidden="true"><Tomo livro={livro} /></div></div>
      <main className="ajustes">
        <div className="fila pontas"><h1>Vista a sua história</h1><Mais rotulo="Mais opções" classe="b c i" opcoes={[comTexto.length > 0 && { icone: "folhas", nome: "PDF de um capítulo", fazer: () => setAvulso(comTexto[0].id) }, { icone: "baixar", nome: "Baixar cópia do livro", fazer: () => tentar(async () => { await baixarCopia(livro.id); avisar("Cópia na pasta de downloads. Guarde em outro lugar também."); }) }]} /></div>
        <div className="duo"><div onBlur={() => !livro.titulo.trim() && mudar({ titulo: "Livro sem título" })}><Campo rotulo="Título" valor={livro.titulo} mudar={(titulo) => mudar({ titulo })} limite={300} /></div><Campo rotulo="Autor" valor={livro.autor} mudar={(autor) => mudar({ autor })} exemplo="Nome que vai na capa" limite={200} /></div>
        {!livro.capa_id && <EscolhaDeCapa desenho={livro.capa_desenho} cor={livro.capa_cor} mudar={mudar} />}
        <div className="fila"><EscolherImagem livroId={livro.id} descricao="capa" avisar={avisar} mudar={(capa_id) => mudar({ capa_id })}>{(carregando) => <span className="b c"><Ic n="imagem" />{carregando ? "Guardando…" : livro.capa_id ? "Trocar imagem" : "Usar minha imagem"}</span>}</EscolherImagem>{livro.capa_id && <button type="button" className="b q" onClick={() => mudar({ capa_id: null })}>Voltar para os desenhos</button>}</div>
        {livro.capa_id && <label className="opcao"><input type="checkbox" checked={Boolean(livro.titulo_na_capa)} onChange={(e) => mudar({ titulo_na_capa: e.target.checked ? 1 : 0 })} />Mostrar título e autor sobre a imagem</label>}
        <div className="fila">{TEXTOS.map((t) => <button key={t.campo} type="button" className="b c" onClick={() => setTexto(t)}><Ic n={livro[t.campo].trim() ? "certo" : "lapis"} />{t.titulo}</button>)}</div>
        {dados.mapas.some((m) => !m.lugar_id) ? <div className="fila"><label className="opcao"><input type="checkbox" checked={Boolean(livro.mapa_no_livro)} onChange={(e) => mudar({ mapa_no_livro: e.target.checked ? 1 : 0 })} />Mapa no livro</label>{Boolean(livro.mapa_no_livro) && <button type="button" className="b q" onClick={() => setMapa(true)}><Ic n="olho" />Ver a página</button>}</div> : <a className="b q inicio" style={{ marginLeft: -16 }} href={caminho(livro.id, "lugares")}><Ic n="lugar" />Criar um mapa para o livro</a>}
        <div className="pilha" style={{ gap: 12 }}><button type="button" className="b p g inicio" disabled={!comTexto.length || ocupado} onClick={() => tentar(async () => setPronto(await exportarPDF(dados, null)))}>{ocupado ? "Montando o livro…" : <>Gerar o livro em PDF<Ic n="seta" /></>}</button><p className="suave">{!comTexto.length ? "Escreva pelo menos um capítulo para gerar o livro." : semTexto ? `${semTexto === 1 ? "1 capítulo sem texto fica" : `${semTexto} capítulos sem texto ficam`} de fora.` : `${quantas(comTexto.length, "capítulo", "capítulos")}, com sumário e contracapa.`}</p></div>
      </main>
      {texto && <Janela titulo={texto.titulo} fechar={() => setTexto(null)}><Area rotulo={texto.campo === "sinopse" ? "Texto que vai atrás do livro" : "Texto"} valor={livro[texto.campo]} mudar={(v) => mudar({ [texto.campo]: v })} exemplo={texto.exemplo} limite={texto.limite} /><button type="button" className="b p inicio" onClick={() => setTexto(null)}>Concluir</button></Janela>}
      {mapa && <PaginaDoMapa fechar={() => setMapa(false)} />}
      {avulso !== null && <Janela titulo="PDF de um capítulo" fechar={() => setAvulso(null)}><label className="campo">Capítulo<select value={avulso} onChange={(e) => setAvulso(e.target.value)}>{comTexto.map((c) => <option key={c.id} value={c.id}>{nomeDoCapitulo(c, dados.capitulos)}</option>)}</select></label><p className="suave">Sai o título e o texto, sem capa.</p><div className="fila"><button type="button" className="b p" disabled={ocupado} onClick={() => tentar(async () => { const p = await exportarPDF(dados, avulso); baixar(p.arquivo, p.nome); setAvulso(null); avisar("O PDF está na pasta de downloads."); })}><Ic n="baixar" />Baixar PDF</button><button type="button" className="b q" onClick={() => setAvulso(null)}>Cancelar</button></div></Janela>}
    </div>
  );
}

function PaginaDoMapa({ fechar }: { fechar: () => void }) {
  const { dados } = useLivro();
  const [pagina, setPagina] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    const letras = [["Alegreya_400Regular", "normal", "400"], ["Alegreya_400Regular_Italic", "italic", "400"], ["Alegreya_700Bold", "normal", "700"]].map(([arquivo, style, weight]) => new FontFace("Alegreya", `url(/fontes/${arquivo}.ttf)`, { style, weight }));
    letras.forEach((l) => document.fonts.add(l));
    Promise.all([paginaDoMapa(dados), ...letras.map((l) => l.load())]).then(([p]) => (p ? setPagina(p as string) : setAviso("O mapa ainda é só mar. Erga uma terra em Lugares para ele entrar no livro.")), (motivo: Error) => setAviso(motivo.message));
  }, []);
  return (
    <Janela titulo="O mapa no livro" fechar={fechar}>
      {aviso && <p className="alerta" role="alert">{aviso}</p>}
      {pagina && <div className="pagina-do-mapa" role="img" aria-label={`Mapa a tinta de ${dados.livro.titulo}`} dangerouslySetInnerHTML={{ __html: pagina }} />}
      <button type="button" className="b c inicio" onClick={fechar}>Fechar</button>
    </Janela>
  );
}
