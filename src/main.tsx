import "@fontsource/alegreya/latin-400.css";
import "@fontsource/alegreya/latin-400-italic.css";
import "@fontsource/alegreya/latin-700.css";
import "@fontsource/alegreya/latin-700-italic.css";
import "@fontsource/alegreya/latin-800.css";
import "@fontsource/alegreya-sans/latin-400.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "@fontsource/alegreya-sans/latin-800.css";
import "./sistema.css";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { abrirSessao } from "./lib/sessao.ts";
import { Amparo } from "./pecas/Amparo.tsx";

const raiz = createRoot(document.getElementById("raiz")!);
async function ligar() {
  try {
    raiz.render(<Amparo><App recuperados={await abrirSessao()} /></Amparo>);
  } catch (erro) {
    raiz.render(<main className="pagina"><h1>A Lunar não abriu</h1><p>{(erro as Error).message}</p><button type="button" className="b p inicio" onClick={() => void ligar()}>Tentar de novo</button></main>);
  }
}
void ligar();
