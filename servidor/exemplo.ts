import { contarPalavras } from "../compartilhado/texto.ts";
import type { No } from "../compartilhado/texto.ts";
import type { Banco } from "./banco.ts";
import { inserir, novoId, um } from "./banco.ts";
import { criarLivro } from "./livros.ts";

const TITULO = "O farol de Pedramar";
const AUTOR = "Livro de exemplo";

const PERSONAGENS = [
  { nome: "Nara", papel: "heroi", quem: "Cuida do farol com o tio desde criança e nunca saiu de Pedramar.", aparencia: "Mãos marcadas de óleo, casaco grande demais, cabelo sempre preso com barbante.", personalidade: "Teimosa e calada. Observa antes de agir.", quer: "Descobrir por que a mãe foi embora.", teme: "Esquecer o rosto da mãe.", segredo: "Já tentou apagar a luz de propósito.", historia: "Aprendeu a acender o farol aos sete anos, na semana em que a mãe não voltou do mar." },
  { nome: "Anselmo", papel: "mentor", quem: "Tio de Nara e guardião do farol há trinta anos.", aparencia: "", personalidade: "Paciente, irônico, cheio de culpa.", quer: "Manter Nara longe da serra.", teme: "Que a névoa leve o que ainda lembra da irmã.", segredo: "Escondeu o diário da mãe de Nara.", historia: "" },
  { nome: "Tomé", papel: "aliado", quem: "Vende mapas de lugares onde nunca pisou.", aparencia: "", personalidade: "Falante, medroso e leal.", quer: "Conhecer um dos lugares que desenha.", teme: "Altura.", segredo: "", historia: "" },
  { nome: "Celina", papel: "vilao", quem: "Compra as lembranças de quem está sofrendo e guarda tudo em garrafas.", aparencia: "Luvas brancas e voz baixa.", personalidade: "Gentil com quem tem algo para vender.", quer: "Uma lembrança feliz que seja dela.", teme: "O silêncio.", segredo: "Não se lembra do próprio nome verdadeiro.", historia: "" },
] as const;

const RELACOES = [
  ["Nara", "Anselmo", "sobrinha", "tio", "Confiança de uma vida inteira, com um segredo no meio."],
  ["Nara", "Tomé", "parceira de viagem", "parceiro de viagem", "Discutem por tudo e não se largam."],
  ["Anselmo", "Celina", "antigo cliente", "compradora de lembranças", "Ele vendeu a ela a noite em que a irmã partiu."],
] as const;

const LUGARES = [
  ["Orvalle", "", "Um litoral estreito, preso entre o mar e a serra. A névoa sobe toda noite e leva a memória de quem dorme no escuro."],
  ["Pedramar", "Orvalle", "Vila de pescadores. Todo mundo escreve o próprio nome na porta de casa, por garantia."],
  ["Farol Velho", "Pedramar", "Cento e doze degraus e cheiro de óleo. A família de Nara mora na base da torre."],
  ["Cais", "Pedramar", "Tábuas podres e redes penduradas. É por onde a névoa chega primeiro."],
  ["Serra Alta", "Orvalle", "A névoa não chega aqui em cima. Quem sobe raramente volta."],
] as const;

const IDEIAS = ["A névoa não mata. Ela faz esquecer.", "Uma criança que chama todo mundo pelo nome errado, até o dia em que acerta."];

const ENREDO: Record<string, { respostas: string[]; quem: string[]; onde: string[] }> = {
  "Mundo comum": { respostas: ["Sobe a escada toda noite para acender a luz que segura a névoa longe da vila.", "A mãe saiu para o mar há nove anos e ninguém fala do assunto."], quem: ["Nara", "Anselmo"], onde: ["Farol Velho"] },
  Chamado: { respostas: ["A chama do farol se apaga sozinha. Na mesma noite, a névoa cobre o cais.", "Os pescadores começam a esquecer o próprio nome."], quem: ["Nara"], onde: ["Cais"] },
  Recusa: { respostas: ["Prometeu ao tio que nunca sairia de Pedramar."], quem: ["Nara", "Anselmo"], onde: ["Farol Velho"] },
  Mentor: { respostas: ["Anselmo mostra o diário da mãe, escondido no farol todo esse tempo.", "Uma lamparina pequena, com o último pedaço da chama."], quem: ["Nara", "Anselmo"], onde: ["Farol Velho"] },
  Travessia: { respostas: ["Deixa a vila antes do amanhecer e pega a trilha da serra."], quem: ["Nara", "Tomé"], onde: ["Serra Alta"] },
  "Provação": { respostas: ["Celina oferece acender a chama em troca da última lembrança que Nara tem da mãe."], quem: ["Nara", "Celina"], onde: ["Serra Alta"] },
};

const CAPITULOS = [
  { titulo: "A última luz", etapa: "Mundo comum", pronto: 1, texto: [
    "Eram cento e doze degraus, e Nara sabia de cor a queixa de cada um. O quarenta rangia. O setenta e três afundava. No cento e doze era preciso abaixar a cabeça, porque a porta tinha sido feita para gente menor, ou mais humilde.",
    "Lá em cima, encheu o reservatório, aparou o pavio e riscou o fósforo. A chama pegou de primeira. Na vila, uma a uma, as janelas se fecharam: era o jeito de Pedramar dizer boa noite.",
    "— Pegou? — gritou Anselmo, da base da torre.",
    "— Sempre pega.",
    "A névoa já vinha pelo mar, baixa e sem pressa. Bateu na luz e parou, como toda noite. Nara ficou olhando até ter certeza. Depois disse em voz alta o nome da mãe, uma vez só, para ouvir que ainda sabia.",
    "*",
    "Acordou no escuro. Demorou a entender o que havia de errado, porque o errado era uma ausência: o quarto não piscava mais.",
  ] },
  { titulo: "Névoa no cais", etapa: "Chamado", pronto: 0, texto: [
    "O pescador estava sentado na beira do cais, com os pés na água e a rede no colo, tentando dar um nó que fazia desde menino.",
    "— Bom dia, seu Benício — disse Nara.",
    "Ele levantou os olhos, educado, como se faz com quem não se conhece.",
    "— Bom dia. A moça sabe de quem é este barco?",
    "O nome dele estava pintado no casco.",
  ] },
  { titulo: "A promessa", etapa: "Recusa", pronto: 0, texto: [] },
];

function documento(linhas: string[]): No {
  return { type: "doc", content: linhas.length ? linhas.map((l) => (l === "*" ? { type: "horizontalRule" } : { type: "paragraph", content: [{ type: "text", text: l }] })) : [{ type: "paragraph" }] };
}

export function abrirExemplo(db: Banco): string {
  const pronto = um<{ id: string }>(db, "SELECT id FROM livros WHERE titulo = ? AND autor = ?", TITULO, AUTOR);
  if (pronto) return pronto.id;
  const livro_id = criarLivro(db, TITULO);
  db.prepare("UPDATE livros SET autor = ?, dedicatoria = ?, sinopse = ? WHERE id = ?").run(AUTOR, "Para quem ainda lembra.", "Toda noite, a luz do farol segura a névoa longe de Pedramar. Na noite em que ela se apaga, a vila começa a esquecer.\n\nNara prometeu nunca sair dali. Agora é a única que ainda se lembra do caminho.", livro_id);
  const papel = (chave: string) => um<{ id: string }>(db, "SELECT id FROM papeis WHERE livro_id = ? AND chave = ?", livro_id, chave)?.id ?? null;
  const pessoas = new Map<string, string>();
  PERSONAGENS.forEach(({ papel: chave, ...p }, i) => {
    pessoas.set(p.nome, novoId());
    inserir(db, "personagens", { id: pessoas.get(p.nome)!, livro_id, papel_id: papel(chave), ...p, ordem: i + 1 });
  });
  RELACOES.forEach(([a, b, a_e, b_e, texto], i) => inserir(db, "relacoes", { id: novoId(), livro_id, a_id: pessoas.get(a)!, b_id: pessoas.get(b)!, a_e, b_e, texto, ordem: i + 1 }));
  const lugares = new Map<string, string>();
  LUGARES.forEach(([nome, pai, descricao], i) => {
    lugares.set(nome, novoId());
    inserir(db, "lugares", { id: lugares.get(nome)!, livro_id, nome, descricao, pai_id: lugares.get(pai) ?? null, ordem: i + 1 });
  });
  for (const nome of ["Nara", "Anselmo"]) inserir(db, "personagem_lugar", { livro_id, lugar_id: lugares.get("Farol Velho")!, personagem_id: pessoas.get(nome)! });
  IDEIAS.forEach((texto, i) => inserir(db, "ideias", { id: novoId(), livro_id, texto, ordem: i + 1 }));
  const etapa = (nome: string) => um<{ id: string }>(db, "SELECT id FROM etapas WHERE livro_id = ? AND nome = ?", livro_id, nome)!.id;
  for (const [nome, { respostas, quem, onde }] of Object.entries(ENREDO)) {
    const etapa_id = etapa(nome);
    respostas.forEach((resposta, i) => db.prepare("UPDATE perguntas SET resposta = ? WHERE id = (SELECT id FROM perguntas WHERE etapa_id = ? ORDER BY ordem LIMIT 1 OFFSET ?)").run(resposta, etapa_id, i));
    for (const p of quem) inserir(db, "etapa_personagem", { livro_id, etapa_id, personagem_id: pessoas.get(p)! });
    for (const l of onde) inserir(db, "etapa_lugar", { livro_id, etapa_id, lugar_id: lugares.get(l)! });
  }
  CAPITULOS.forEach((c, i) => {
    const id = novoId();
    const no = documento(c.texto);
    inserir(db, "capitulos", { id, livro_id, titulo: c.titulo, texto: JSON.stringify(no), palavras: contarPalavras(no), pronto: c.pronto, ordem: i + 1 });
    inserir(db, "capitulo_etapa", { livro_id, capitulo_id: id, etapa_id: etapa(c.etapa) });
  });
  return livro_id;
}
