import { DESENHO_DA_CAPA } from "../../compartilhado/pdf.ts";

export function Capa({ titulo, autor, imagemId }: { titulo: string; autor: string; imagemId: string | null }) {
  return (
    <div className="capa" aria-hidden="true">
      <img src={imagemId ? `/api/imagens/${imagemId}` : `data:image/svg+xml,${encodeURIComponent(DESENHO_DA_CAPA)}`} alt="" />
      {!imagemId && <div><b>{titulo}</b><span>{autor}</span></div>}
    </div>
  );
}
