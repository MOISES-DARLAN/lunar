import { useState } from "react";
import type { Ideia } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho } from "../lib/rota.ts";
import { Confirmar, Janela, PedirNome } from "../pecas/pecas.tsx";

type Destino = "personagem" | "lugar" | "etapa";

export function Ideias() {
  const { dados, criar, apagar, mudar, executar } = useLivro();
  const [nova, setNova] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [virar, setVirar] = useState<{ ideia: Ideia; destino: Destino } | null>(null);
  const [excluir, setExcluir] = useState<Ideia | null>(null);
  const [etapa, setEtapa] = useState(dados.etapas[0]?.id ?? "");
  const soltas = dados.ideias.filter((i) => !i.virou_tipo);
  const usadas = dados.ideias.filter((i) => i.virou_tipo);

  const guardar = async () => {
    if (!nova.trim() || ocupado) return;
    setOcupado(true);
    try {
      await criar("ideias", { texto: nova.trim() });
      setNova("");
    } catch {
      return;
    } finally {
      setOcupado(false);
    }
  };
  const transformar = (corpo: Record<string, unknown>) => executar("POST", `/ideias/${virar!.ideia.id}/transformar`, { tipo: virar!.destino, ...corpo });
  const destinoDe = (i: Ideia) => {
    const [lista, parte, nome] = i.virou_tipo === "personagem" ? [dados.personagens, "personagens", "Personagem"] as const : i.virou_tipo === "lugar" ? [dados.lugares, "lugares", "Lugar"] as const : [dados.etapas, "enredo", "Enredo"] as const;
    const alvo = (lista as { id: string; nome: string }[]).find((x) => x.id === i.virou_id);
    return alvo && <a href={caminho(dados.livro.id, parte, alvo.id)}>{nome}: {alvo.nome}</a>;
  };

  return (
    <main className="pagina">
      <div className="fila pontas"><h1>Ideias</h1><a className="segundo" href={caminho(dados.livro.id, "ia")}>Organizar com uma IA</a></div>
      <form className="pilha junto" onSubmit={(e) => (e.preventDefault(), void guardar())}>
        <textarea aria-label="Nova ideia" value={nova} onChange={(e) => setNova(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && e.ctrlKey) void guardar(); }} placeholder="Escreva a ideia do jeito que ela veio…" style={{ minHeight: 110, fontSize: 21 }} />
        <button className="principal inicio" disabled={!nova.trim() || ocupado}>Guardar ideia</button>
      </form>
      {soltas.length > 0 && (
        <ul className="linhas">
          {soltas.map((i) => (
            <li key={i.id}>
              <textarea className="cresce" aria-label="Ideia" value={i.texto} onChange={(e) => mudar("ideias", i.id, { texto: e.target.value })} style={{ minHeight: 48, fontSize: 21 }} />
              <label className="fila suave" style={{ flexWrap: "nowrap" }}>Transformar em
                <select style={{ width: 170 }} value="" onChange={(e) => setVirar({ ideia: i, destino: e.target.value as Destino })}>
                  <option value="">Escolher</option><option value="personagem">Personagem</option><option value="lugar">Lugar</option><option value="etapa">Parte do enredo</option>
                </select>
              </label>
              <button type="button" className="simples" onClick={() => setExcluir(i)}>Apagar</button>
            </li>
          ))}
        </ul>
      )}
      {usadas.length > 0 && (
        <details><summary>Já usadas ({usadas.length})</summary>
          <ul className="linhas">{usadas.map((i) => <li key={i.id}><span className="cresce escrito">{i.texto}</span>{destinoDe(i)}</li>)}</ul>
        </details>
      )}
      {virar && virar.destino !== "etapa" && (
        <PedirNome titulo={virar.destino === "personagem" ? "Virar personagem" : "Virar lugar"} rotulo="Nome" exemplo="Pode ser provisório" acao={virar.destino === "personagem" ? "Criar personagem" : "Criar lugar"} fechar={() => setVirar(null)} criar={(nome) => transformar({ nome })}>
          <p className="escrito">{virar.ideia.texto}</p>
        </PedirNome>
      )}
      {virar?.destino === "etapa" && (
        <Janela titulo="Levar para o enredo" fechar={() => setVirar(null)}>
          <p className="escrito">{virar.ideia.texto}</p>
          <label className="campo"><span>Etapa</span><select value={etapa} onChange={(e) => setEtapa(e.target.value)}>{dados.etapas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>
          <div className="fila"><button type="button" className="principal" disabled={!etapa} onClick={() => void transformar({ etapa_id: etapa }).then(() => setVirar(null), () => {})}>Levar para esta etapa</button><button type="button" className="segundo" onClick={() => setVirar(null)}>Cancelar</button></div>
        </Janela>
      )}
      {excluir && <Confirmar titulo="Apagar esta ideia?" texto={excluir.texto} acao="Apagar ideia" sim={() => apagar("ideias", excluir.id)} fechar={() => setExcluir(null)} />}
    </main>
  );
}
