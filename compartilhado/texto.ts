export type Marca = { type: string };
export type No = { type: string; text?: string; marks?: Marca[]; content?: No[] };

export const DOCUMENTO_VAZIO: No = { type: "doc", content: [{ type: "paragraph" }] };

export function lerDocumento(texto: string | null | undefined): No {
  if (!texto) return DOCUMENTO_VAZIO;
  try {
    const no = JSON.parse(texto) as No;
    return no && no.type === "doc" && Array.isArray(no.content) ? no : DOCUMENTO_VAZIO;
  } catch {
    return DOCUMENTO_VAZIO;
  }
}

export function textoPuro(no: No): string {
  if (no.type === "text") return no.text ?? "";
  if (no.type === "hardBreak") return "\n";
  const partes = (no.content ?? []).map(textoPuro);
  return partes.join(no.type === "doc" ? "\n" : "");
}

export function contarPalavras(no: No): number {
  return textoPuro(no).match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}
