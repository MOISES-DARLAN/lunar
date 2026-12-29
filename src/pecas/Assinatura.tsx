export const Assinatura = ({ solta }: { solta?: boolean }) => (
  <p className={solta ? "assinatura solta" : "assinatura"}>Artifex Lunar, versão {__VERSAO__}. Feita por <a href="https://github.com/MOISES-DARLAN" target="_blank" rel="noopener noreferrer">Moisés Darlan</a></p>
);
