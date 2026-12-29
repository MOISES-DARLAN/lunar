import { useEffect, useState } from "react";

export function useAviso(): [(t: string) => void, React.ReactNode] {
  const [aviso, setAviso] = useState({ texto: "", vez: 0 });
  useEffect(() => {
    if (!aviso.texto) return;
    const relogio = setTimeout(() => setAviso((a) => ({ ...a, texto: "" })), 5000);
    return () => clearTimeout(relogio);
  }, [aviso]);
  return [(texto) => setAviso((a) => ({ texto, vez: a.vez + 1 })), <div key="aviso" role="status">{aviso.texto && <div key={aviso.vez} className="aviso">{aviso.texto}</div>}</div>];
}
