import { Component } from "react";
import type { ReactNode } from "react";
import { esvaziar } from "../lib/fila.ts";

export class Amparo extends Component<{ children: ReactNode }, { caiu: boolean }> {
  state = { caiu: false };
  static getDerivedStateFromError() {
    return { caiu: true };
  }
  componentDidCatch() {
    void esvaziar();
  }
  render() {
    if (!this.state.caiu) return this.props.children;
    return (
      <main className="pagina">
        <h1>Esta tela parou de funcionar</h1>
        <p>O que você escreveu está guardado. Abra a tela de novo para continuar.</p>
        <div className="fila">
          <button type="button" className="principal" onClick={() => location.reload()}>Abrir de novo</button>
          <button type="button" className="segundo" onClick={() => { location.hash = "#/"; location.reload(); }}>Meus livros</button>
        </div>
      </main>
    );
  }
}
