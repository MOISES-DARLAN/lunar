# Artifex Lunar

A Artifex Lunar é um ambiente de escrita para livros de ficção. Ela reúne ideias, personagens, lugares e enredo em um só lugar, usa a jornada do herói como guia e exporta o livro pronto em PDF.

Quem escreve é a pessoa. A Lunar pergunta, organiza e lembra.

![Tela de apresentação da Lunar](.github/imagens/apresentacao.png)

## Início rápido

**Requisito:** [Node.js](https://nodejs.org) 24 ou mais recente.

```bash
git clone https://github.com/MOISES-DARLAN/lunar.git
cd lunar
npm install
npm run build
npm start
```

Abra [http://localhost:5180](http://localhost:5180).

No Windows, também é possível dar dois cliques em `Lunar.cmd`, que prepara o projeto na primeira vez e abre o navegador.

Para conhecer o produto sem começar do zero, escolha **Ver um exemplo** em Meus livros.

## Recursos

| Recurso | Descrição |
|---|---|
| **Ideias** | Anotações rápidas que viram personagem, lugar ou parte do enredo sem redigitar |
| **Personagens** | Fichas com imagem, papel na história e relações que aparecem nas duas pontas |
| **Lugares** | Mundos, cidades e casas organizados um dentro do outro, em lista ou no mapa |
| **Mapa** | Um mundo em 3D para esculpir, povoar e percorrer a pé, com vilas, cidades e castelos que se abrem por dentro |
| **Enredo** | Doze etapas da jornada do herói, com perguntas que usam os nomes da sua história |
| **Escrita** | Editor com o roteiro, os personagens e os lugares da cena ao lado do texto |
| **Versões** | Salvamento automático e retorno a versões anteriores de cada capítulo |
| **Capas** | Cinco ilustrações e cinco cores, ou a sua própria imagem |
| **PDF** | Capa, mapa a tinta, sumário, capítulos e contracapa em 14 x 21 cm, do livro inteiro ou de um capítulo |

### Um guia, não uma regra

As etapas podem ser puladas, unidas, renomeadas, reordenadas ou criadas. Papéis e perguntas também são editáveis, e cada livro tem os seus.

![Enredo de um livro, com as doze etapas da jornada](.github/imagens/enredo.png)

### A história ao lado do texto

Ao abrir um capítulo, a Lunar mostra o que foi planejado para aquela parte, quem está na cena e onde ela acontece.

![Tela de escrita com o roteiro do capítulo ao lado](.github/imagens/escrita.png)

### Do rascunho ao livro

![Capa e contracapa prontas para exportar em PDF](.github/imagens/capa.png)

## Uso com inteligência artificial

A Lunar não se conecta a nenhum serviço de IA. Se você quiser ajuda para organizar as ideias:

1. A Lunar monta um pedido com o que você já escreveu.
2. Você cola o pedido na IA de sua preferência e traz a resposta de volta.
3. Você escolhe, item por item, o que entra no livro.

Nada do que você escreveu é substituído sem a sua marcação, e a importação pode ser desfeita. O pedido instrui a IA a não escrever cenas, diálogos nem capítulos.

## Dados e privacidade

Esta seção trata da versão que roda no computador, descrita no início rápido.

- Os livros ficam em um banco SQLite na pasta `dados`, no seu computador. Não há conta, telemetria nem envio de textos para servidores externos.
- O servidor aceita conexões apenas do próprio computador.
- Se o servidor parar durante a escrita, o texto pendente fica guardado no navegador e é salvo quando ele volta.
- Uma cópia de segurança é feita a cada dia de uso e mantida por 60 dias. Livros e capítulos com texto que forem apagados ficam 30 dias em **Apagados**.

As cópias automáticas ficam no mesmo disco. Para se proteger de uma falha do equipamento, use **Baixar cópia**, no menu do livro, e guarde o arquivo em outro lugar.

## Arquitetura

```text
src/             Interface em React
src/mapa/        Terreno, construções e desenho do mapa em 3D
servidor/        API em Hono, banco de dados e cópias de segurança
compartilhado/   Jornada, geração do PDF, pedido para IA e tipos
nuvem/           Entrada da versão online, com contas
migrations/      Estrutura do banco de dados
testes/          Testes automatizados
```

| Camada | Tecnologia |
|---|---|
| Interface | React, Vite, TypeScript |
| Editor | TipTap |
| Mapa | WebGL 2, sem bibliotecas |
| Servidor | Node.js ou Cloudflare Workers, Hono |
| Banco de dados | SQLite, pelo módulo nativo do Node.js, ou Cloudflare D1 |
| PDF | pdfmake, gerado no navegador |

## Desenvolvimento

| Comando | Função |
|---|---|
| `npm start` | Inicia o servidor na porta 5180 |
| `npm run dev` | Inicia a interface com atualização imediata na porta 5182; requer o servidor ligado |
| `npm run build` | Verifica os tipos e gera a versão final da interface |
| `npm run teste` | Executa os testes automatizados |

| Variável | Função | Padrão |
|---|---|---|
| `LUNAR_PORTA` | Porta do servidor | `5180` |
| `LUNAR_DADOS` | Pasta dos livros e das cópias | `dados` |

## Suporte

Encontrou um problema ou tem uma sugestão? Abra uma [issue](https://github.com/MOISES-DARLAN/lunar/issues) com os passos para reproduzir e a versão do Node.js. Não inclua trechos do seu livro nem dados pessoais.

## Licença

Copyright © 2026 Moisés Darlan. Todos os direitos reservados.

O código está disponível para consulta e para uso pessoal, sem fins comerciais. Redistribuição, venda e uso comercial dependem de autorização prévia do autor.

As fontes [Alegreya](public/fontes/LICENCA-ALEGREYA.txt) e [Google Sans Flex](public/fontes/LICENCA-GOOGLE-SANS-FLEX.txt) são distribuídas sob a SIL Open Font License. As demais dependências seguem as próprias licenças.
