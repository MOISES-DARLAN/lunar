import { useEffect, useRef } from "react";
import { ESTRADA, FLORESTA, MAR, N, RIO, paraGrade } from "../../compartilhado/terreno.ts";
import type { Terreno } from "../../compartilhado/terreno.ts";

function tom(t: Terreno, k: number): [number, number, number] {
  const h = t.altura[k] - MAR, tinta = t.tinta[k];
  if (h <= 0) return h > -8 ? [124, 196, 198] : h > -22 ? [62, 155, 166] : [44, 124, 137];
  if (tinta === RIO) return [63, 147, 160];
  if (tinta === ESTRADA) return [235, 211, 164];
  if (tinta === FLORESTA) return [44, 107, 117];
  return h < 7 ? [243, 222, 154] : h > 88 ? [246, 242, 252] : h > 52 ? [154, 140, 198] : [140, 196, 154];
}

export function Miniatura({ terreno }: { terreno: Terreno }) {
  const tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const x = tela.current!.getContext("2d")!, imagem = x.createImageData(N, N);
    for (let k = 0; k < N * N; k++) {
      const luz = terreno.altura[k] > MAR ? Math.min(1.25, Math.max(0.6, 1 + (terreno.altura[k] - terreno.altura[Math.max(0, k - N - 1)]) * 0.035)) : 1;
      imagem.data.set([...tom(terreno, k).map((v) => Math.min(255, v * luz)), 255], k * 4);
    }
    x.putImageData(imagem, 0, 0);
    for (const o of terreno.obras ?? []) {
      if (o.tipo === "lampiao") continue;
      const lado = o.tipo === "torreao" ? 9 : ["casa", "sobrado", "templo"].includes(o.tipo) ? 4 : 2.4;
      x.fillStyle = ["muro", "torre", "torreao", "portao", "pedra"].includes(o.tipo) ? "#C9C2DA" : ["ponte", "pier", "barco"].includes(o.tipo) ? "#8A6B55" : "#8570BF";
      x.fillRect(paraGrade(o.x) - lado / 2, paraGrade(o.z) - lado / 2, lado, lado);
    }
  }, [terreno]);
  return <canvas ref={tela} width={N} height={N} className="mini-mapa" aria-hidden="true" />;
}
