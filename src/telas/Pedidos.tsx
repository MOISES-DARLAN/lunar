import { useState } from "react";
import type { PedidoDeSenha } from "../../compartilhado/tipos.ts";
import { pedir } from "../lib/api.ts";
import { Ic } from "../pecas/icones.tsx";
import { Janela, useOcupado } from "../pecas/pecas.tsx";

export function Pedidos({ pedidos, reler, fechar }: { pedidos: PedidoDeSenha[]; reler: () => Promise<void>; fechar: () => void }) {
  const [link, setLink] = useState<{ email: string; texto: string; copiado: boolean } | null>(null);
  const [recado, setRecado] = useState("");
  const [ocupado, fazer] = useOcupado();
  const tentar = (acao: () => Promise<unknown>) => void fazer(() => acao().catch((erro: Error) => setRecado(erro.message)));
  const gerar = (p: PedidoDeSenha) => tentar(async () => {
    const { token } = await pedir<{ token: string }>("POST", `/pedidos-de-senha/${p.id}/link`, {});
    const texto = `${location.origin}/#/nova-senha/${token}`;
    const copiado = await navigator.clipboard.writeText(texto).then(() => true, () => false);
    setLink({ email: p.email, texto, copiado });
    await reler();
  });
  return (
    <Janela titulo="Pedidos de nova senha" fechar={fechar}>
      <p>Envie cada link só para o e-mail da própria conta. Quem tiver o link consegue entrar nela.</p>
      {recado && <p className="alerta" role="alert">{recado}</p>}
      {link && <div className="convite" role="status"><b>{link.copiado ? "Link copiado" : "Copie o link"}</b><p>Mande para {link.email}. Vale por 24 horas e só funciona uma vez.</p><input className="entrada-solta" type="text" readOnly value={link.texto} aria-label="Link de nova senha" onFocus={(e) => e.target.select()} /></div>}
      <ul className="linhas">{pedidos.map((p) => <li key={p.id}><span className="cresce"><b>{p.nome}</b><br /><span className="suave">{p.email}, {new Date(p.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span></span><button type="button" className="b c" disabled={ocupado} onClick={() => gerar(p)}><Ic n="copiar" />{p.com_link ? "Gerar outro" : "Copiar link"}</button><button type="button" className="b q i" aria-label={`Descartar pedido de ${p.nome}`} disabled={ocupado} onClick={() => tentar(async () => { await pedir("DELETE", `/pedidos-de-senha/${p.id}`); await reler(); })}><Ic n="lixo" /></button></li>)}{!pedidos.length && <li className="suave">Nenhum pedido esperando.</li>}</ul>
      <button type="button" className="b c inicio" onClick={fechar}>Fechar</button>
    </Janela>
  );
}
