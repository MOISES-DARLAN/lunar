export function nomeDoArquivo(texto: string): string {
  const limpo = texto.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "");
  return limpo.slice(0, 90).trim() || "livro";
}
