declare const __VERSAO__: string;
declare module "pdfmake/build/pdfmake";
interface Window {
  turnstile?: { render: (alvo: HTMLElement, opcoes: { sitekey: string; language: string; callback: (resposta: string) => void; "expired-callback": () => void }) => string; reset: (id: string) => void };
}
