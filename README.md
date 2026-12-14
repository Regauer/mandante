# Mandante

Simulador de gestão de futebol sul-americano para Windows, feito com **TypeScript, React e Tauri v2**. Funciona offline: você assume um clube como gestor e cuida de elenco, táticas, mercado de transferências, finanças e diretoria, temporada após temporada.

> Projeto pessoal em desenvolvimento. Este repositório traz o código do jogo e um **universo fictício** (clubes, jogadores e cidades gerados). O pacote com dados reais que uso no meu computador fica fora do repositório.

## O que já funciona

- Motor de partidas por zonas (grade 12 × 8), que usa os atributos dos jogadores e 14 características de estilo de jogo, sem depender de um "overall".
- Partida ao vivo em campo de botão e tática desenhada arrastando os jogadores.
- Ligas com acesso e rebaixamento, copa nacional, copas continentais e torneios mundiais definidos em arquivos de dados.
- Mercado de transferências com janelas, preço pela importância do jogador no elenco, propostas recebidas e compra parcelada.
- Finanças com cotas de TV, prêmios, salários, empréstimos, dívida e risco de falência.
- Três modos de jogo (Realista total, Equilibrado e Dinâmico) que mudam só a vida do gestor, nunca a força dos adversários.
- "Neblina do olheiro": no modo Realista os números de jogadores de outros clubes têm uma margem de erro.
- Saves gravados pelo Rust com gravação atômica e cópias de segurança.

## Como o código é organizado

| Pasta | Papel |
|---|---|
| `src/nucleo/` | Regras do jogo em TypeScript puro (motor, gerador, entidades). Não importa React nem Tauri. |
| `src/aplicacao/` | Coordena os casos de uso: rodadas, mercado, finanças. |
| `src/interface/` | Telas em React. Só mostra e recebe ações. |
| `src/laboratorio/` | Simula milhares de partidas e várias temporadas para calibrar o equilíbrio. |
| `dados/` | Regras de competição, modos, lesões e nomes em JSON, não no código. |
| `src-tauri/` | Aplicativo desktop (Rust) e gravação dos saves. |

Toda aleatoriedade passa por um gerador com semente: a mesma semente sempre produz o mesmo resultado, o que deixa os testes determinísticos.

## Rodar

```bash
npm install
npm test               # testes (Vitest)
npm run typecheck      # checagem de tipos
npm run lab:partidas   # milhares de partidas comparadas com faixas de referência
npm run app:dev        # abre o aplicativo desktop (precisa do Rust instalado)
```

O histórico de decisões do projeto está em [`documentacao/decisoes.md`](documentacao/decisoes.md).

Feito por Nícolas Regauer de Souza.
