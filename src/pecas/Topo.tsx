import { ErroApi, pedir } from "../lib/api.ts";
import { esvaziar, haPendentes } from "../lib/fila.ts";
import { ir } from "../lib/rota.ts";
import { esquecerConta, useSessao } from "../lib/sessao.ts";
import { Marca, Rosto } from "./cena.tsx";
import { Ic } from "./icones.tsx";
import { Mais } from "./pecas.tsx";

export function Topo({ parte, avisar }: { parte: "livros" | "apagados" | "conta" | "copias"; avisar: (t: string) => void }) {
  const { modo, conta } = useSessao();
  const sair = async () => {
    try {
      await esvaziar();
      if (haPendentes()) return avisar("Ainda há texto esperando para ser salvo. Espere a conexão voltar para sair.");
      await pedir("POST", "/sair", {});
    } catch (erro) {
      if (!(erro instanceof ErroApi && erro.status === 401)) return avisar((erro as Error).message);
    }
    ir("#/inicio");
    esquecerConta();
  };
  const aba = (p: typeof parte, destino: string) => ({ className: "aba some-cel", href: destino, "aria-current": p === parte ? ("page" as const) : undefined });
  return (
    <header className="topo escuro">
      <Marca />
      <a {...aba("livros", "#/")}><Ic n="estante" />Meus livros</a>
      <a {...aba("apagados", "#/apagados")}><Ic n="lixo" />Apagados</a>
      {modo === "local" && <a {...aba("copias", "#/copias")}><Ic n="relogio" />Cópias</a>}
      <div className={modo === "online" && conta ? "eu" : "eu some-cel"}>
        {modo === "online" && conta ? (
          <Mais classe="aba" opcoes={[{ icone: "pessoas", nome: "Sua conta", fazer: () => ir("#/conta") }, { icone: "ajuda", nome: "Conhecer a Lunar", fazer: () => ir("#/inicio") }, { icone: "sair", nome: "Sair", fazer: () => void sair() }]}><Rosto pessoa={{ ...conta, imagem_id: null }} />{conta.nome}</Mais>
        ) : <a className="aba" href="#/inicio"><Ic n="ajuda" />Conhecer a Lunar</a>}
      </div>
      <div className="so-cel"><Mais rotulo="Menu" classe="b c i" opcoes={[
        parte !== "livros" && { icone: "estante", nome: "Meus livros", fazer: () => ir("#/") },
        parte !== "apagados" && { icone: "lixo", nome: "Apagados", fazer: () => ir("#/apagados") },
        modo === "local" && parte !== "copias" && { icone: "relogio", nome: "Cópias", fazer: () => ir("#/copias") },
        modo === "local" && { icone: "ajuda", nome: "Conhecer a Lunar", fazer: () => ir("#/inicio") },
      ]} /></div>
    </header>
  );
}
