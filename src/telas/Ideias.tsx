import { useState } from "react";
import type { Ideia } from "../../compartilhado/tipos.ts";
import { useLivro } from "../lib/livro.tsx";
import { caminho } from "../lib/rota.ts";
import { Ic } from "../pecas/icones.tsx";
import { Confirmar, Escrito, Janela, Mais, PedirNome, useOcupado } from "../pecas/pecas.tsx";

type Destino = "personagem" | "lugar" | "etapa";

export function Ideias() {
  const { dados, criar, apagar, mudar, executar } = useLivro();
  const [nova, setNova] = useState("");
  const [virar, setVirar] = useState<{ ideia: Ideia; destino: Destino } | null>(null);
  const [excluir, setExcluir] = useState<Ideia | null>(null);
  const [etapa, setEtapa] = useState(dados.etapas[0]?.id ?? "");
  const [ocupado, fazer] = useOcupado();
  const soltas = dados.ideias.filter((i) => !i.virou_tipo);
  const usadas = dados.ideias.filter((i) => i.virou_tipo);
  const guardar = async () => nova.trim() && !ocupado && (await fazer(() => criar("ideias", { texto: nova.trim() }))) && setNova("");
  const transformar = (corpo: Record<string, unknown>) => executar("POST", `/ideias/${virar!.ideia.id}/transformar`, { tipo: virar!.destino, ...corpo });
  const destinoDe = (i: Ideia) => {
    const [lista, parte, nome] = i.virou_tipo === "personagem" ? [dados.personagens, "personagens", "Personagem"] as const : i.virou_tipo === "lugar" ? [dados.lugares, "lugares", "Lugar"] as const : [dados.etapas, "enredo", "Enredo"] as const;
    const alvo = (lista as { id: string; nome: string }[]).find((x) => x.id === i.virou_id);
    return alvo && <a className="b q" href={caminho(dados.livro.id, parte, alvo.id)}>{nome}: {alvo.nome}<Ic n="seta" /></a>;
  };
  return (
    <main className="pagina">
      <div className="fila pontas"><h1>Ideias</h1><a className="b c" href={caminho(dados.livro.id, "ia")}>Organizar com uma IA</a></div>
      <form className="nova-ideia" onSubmit={(e) => (e.preventDefault(), void guardar())}><textarea aria-label="Nova ideia" value={nova} onChange={(e) => setNova(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && e.ctrlKey) void guardar(); }} placeholder="Escreva do jeito que veio…" /><button className="b p g" disabled={!nova.trim() || ocupado}>Guardar</button></form>
      {soltas.length > 0 && <div className="notas">{soltas.map((i) => (
        <div key={i.id} className="nota-solta"><Escrito rotulo="Ideia" valor={i.texto} mudar={(texto) => mudar("ideias", i.id, { texto })} /><div className="fila pontas" style={{ margin: "0 -8px" }}><Mais lado="esq" classe="b q" opcoes={[{ icone: "pessoas", nome: "Virar personagem", fazer: () => setVirar({ ideia: i, destino: "personagem" }) }, { icone: "lugar", nome: "Virar lugar", fazer: () => setVirar({ ideia: i, destino: "lugar" }) }, { icone: "trama", nome: "Levar para o enredo", fazer: () => setVirar({ ideia: i, destino: "etapa" }) }]}>Usar no livro<Ic n="seta" /></Mais><button type="button" className="b q i" aria-label="Apagar ideia" onClick={() => setExcluir(i)}><Ic n="lixo" /></button></div></div>
      ))}</div>}
      {usadas.length > 0 && <details><summary style={{ cursor: "pointer", fontWeight: 650, fontSize: 17.8 }}>Já estão no livro ({usadas.length})</summary><ul className="linhas" style={{ marginTop: 16 }}>{usadas.map((i) => <li key={i.id}><span className="cresce serif" style={{ fontSize: 17.8 }}>{i.texto}</span>{destinoDe(i)}</li>)}</ul></details>}
      {virar && virar.destino !== "etapa" && <PedirNome titulo={virar.destino === "personagem" ? "Virar personagem" : "Virar lugar"} rotulo="Nome" exemplo="Pode ser provisório" acao={virar.destino === "personagem" ? "Criar personagem" : "Criar lugar"} fechar={() => setVirar(null)} criar={(nome) => transformar({ nome })}><p className="serif" style={{ fontSize: 18.7 }}>{virar.ideia.texto}</p></PedirNome>}
      {virar?.destino === "etapa" && <Janela titulo="Levar para o enredo" fechar={() => setVirar(null)}><p className="serif" style={{ fontSize: 18.7 }}>{virar.ideia.texto}</p><label className="campo">Etapa<select value={etapa} onChange={(e) => setEtapa(e.target.value)}>{dados.etapas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label><div className="fila"><button type="button" className="b p" disabled={!etapa || ocupado} onClick={async () => (await fazer(() => transformar({ etapa_id: etapa }))) && setVirar(null)}>Levar para esta etapa</button><button type="button" className="b q" onClick={() => setVirar(null)}>Cancelar</button></div></Janela>}
      {excluir && <Confirmar titulo="Apagar esta ideia?" texto={excluir.texto} acao="Apagar ideia" sim={() => apagar("ideias", excluir.id)} fechar={() => setExcluir(null)} />}
    </main>
  );
}
