import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";

const semMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function luz(cheia: number): string {
  if (cheia <= 0.01) return "";
  return `M50 10A40 40 0 0 1 50 90A${(40 * Math.abs(Math.cos(Math.PI * cheia))).toFixed(2)} 40 0 0 ${cheia < 0.5 ? 0 : 1} 50 10Z`;
}

export function Lua({ cheia, className, style, nome }: { cheia: number; className?: string; style?: CSSProperties; nome?: string }) {
  return (
    <svg viewBox="10 10 80 80" className={className} style={style} {...(nome ? { role: "img", "aria-label": nome } : { "aria-hidden": true })}>
      <circle cx="50" cy="50" r="40" fill="#1C525B" />
      <path d={luz(cheia)} fill="#F7D154" />
    </svg>
  );
}

export function LuaViva({ cheia, inicio = cheia, className, style }: { cheia: number; inicio?: number; className?: string; style?: CSSProperties }) {
  const atual = useRef(inicio);
  const [valor, setValor] = useState(inicio);
  useEffect(() => {
    const de = atual.current;
    if (de === cheia) return;
    if (semMovimento()) {
      atual.current = cheia;
      setValor(cheia);
      return;
    }
    const comeco = performance.now();
    let quadro = requestAnimationFrame(function passo(agora) {
      const t = Math.min(1, Math.max(0, (agora - comeco) / 1000));
      atual.current = de + (cheia - de) * (1 - (1 - t) ** 3);
      setValor(atual.current);
      if (t < 1) quadro = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro);
  }, [cheia]);
  return <Lua cheia={valor} className={className} style={style} />;
}
