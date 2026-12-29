import { useEffect, useRef, useState } from "react";

const semMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function desenho(cheia: number): string {
  if (cheia <= 0.01) return "";
  const raio = 40 * Math.abs(Math.cos(Math.PI * cheia));
  return `M50 10A40 40 0 0 1 50 90A${raio.toFixed(2)} 40 0 0 ${cheia < 0.5 ? 0 : 1} 50 10Z`;
}

export function LuaViva({ cheia, inicio = cheia, className }: { cheia: number; inicio?: number; className?: string }) {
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
      const t = Math.min(1, (agora - comeco) / 1100);
      atual.current = de + (cheia - de) * (1 - (1 - t) ** 3);
      setValor(atual.current);
      if (t < 1) quadro = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro);
  }, [cheia]);
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="#1C525B" />
      <path d={desenho(valor)} fill="#F7D154" />
    </svg>
  );
}
