# Mandante

Jogo de carreira no futebol para Windows, feito com **TypeScript, React e Tauri v2**. Funciona offline: você assume um clube e cuida de elenco, tática, negociações, olheiros, dinheiro e diretoria, temporada após temporada.

> Este repositório traz um **mundo inventado**: 1.085 clubes e mais de 22 mil jogadores com nomes, escudos, taças e cenários criados para o jogo. Não há fotos, escudos nem nomes de atletas reais; nas seleções, só o nome do país é de verdade. O projeto não tem ligação com clubes, ligas, federações ou outros jogos.

## O que tem no jogo

**Em campo**
- Partida ao vivo com os 22 jogadores se movendo por conta própria (passe, marcação, desmarque, impedimento), em 1x, 2x, 4x ou direto para o resultado. O relógio acompanha a velocidade.
- Cinco modos de jogo (equilibrado, toque de bola, pelas pontas, jogo direto e contra-ataque), para você e para os adversários: triângulos, tabelas, ultrapassagens, viradas e pressão mudam conforme a tática e a formação.
- Desenho tático sempre à vista: as linhas do time que defende e os triângulos em volta da bola, com passe aberto em linha cheia e fechado em tracejado.
- Dezessete jogadas coletivas (ultrapassagem, saída de três, lateral que vira volante, falso nove, contra-ataque), escolhidas pela tática e pelas características de quem está em campo.
- Condições realistas opcionais: chuva, calor, altitude, gramado e viagem só mudam a partida se você ligar.
- Treino individual para aprender posição ou característica, com prazo conforme a distância, a idade e o que o jogador já conhece.
- Motor de partidas que usa só os atributos e o estilo de cada jogador, nunca o nível geral.
- Preleção e gritos com a chance de dar certo ou errado à vista, uma opção recomendada e o resultado na hora. É um empurrão, não o que decide o jogo.
- A força do elenco manda, mas a zebra existe: tática, mando, moral e cansaço aproximam ou afastam os times, sempre com um limite.
- Catorze características com emblema próprio (garçom, cadeado da defesa, ampulheta do meio), cada uma com um bônus pequeno.
- Capitão, cobradores e clássicos que pesam na moral.
- Tática desenhada arrastando os jogadores; os técnicos adversários mudam a escalação conforme o jogo.

**Na carreira**
- Objetivos do mês em três níveis (normal, médio e difícil) e objetivos da temporada, que mudam conforme o ano anterior e as copas.
- Negociação por conversa com clube, jogador e empresário; parcelas e trocas de proposta. No empréstimo dá para discutir a parte do salário, a taxa, a opção de compra e a vaga de titular.
- Convites para treinar uma seleção sem largar o clube: negocie início, duração e meta, convoque 26 jogadores e dispute eliminatórias, torneios continentais e a copa.
- Obras no estádio, com prazo e custo.
- Olheiros que você contrata e manda observar regiões.
- Notificações separadas das notícias, com uma aba para os conselhos de auxiliares e olheiros.
- Evolução, auge e queda por idade e posição, com nível que acompanha a fase do jogador e o ganho da temporada sempre à vista.
- Conquistas, nível de gestor, cenas de troféu, reforço e fim de temporada (dá para desligar).
- Três modos de jogo, que mudam a vida do gestor e nunca a força dos adversários.

**No mundo**
- Ligas de dezenas de países com acesso e rebaixamento (quatro divisões na Inglaterra e no Brasil), estaduais, copas nacionais, continentais com fase de liga e mundial de clubes a cada quatro anos.
- Clubes que só jogam o estadual podem subir: uma seletiva dá vaga na quarta divisão.
- 177 seleções com ranking e calendário próprio. As ligas param nas datas de seleções quando cabe.
- Todos os outros confrontos são simulados, com tabelas, artilharia e transferências entre clubes.

## Instalar

Baixe o `Instalar.Mandante.Livre.exe` na página de [versões](https://github.com/Regauer/mandante/releases) e siga as quatro telas. O instalador não é assinado, então o Windows pode mostrar um aviso na primeira vez: clique em **Mais informações** e depois em **Executar assim mesmo**.

## Como o código é organizado

| Pasta | Papel |
|---|---|
| `src/nucleo/` | Regras do jogo em TypeScript puro (motor, gerador, entidades). Não importa React nem Tauri. |
| `src/aplicacao/` | Coordena os casos de uso: rodadas, mercado, finanças, metas, conselhos. |
| `src/interface/` | Telas em React. Só mostra e recebe ações. |
| `src/laboratorio/` | Simula milhares de partidas e várias temporadas para calibrar o equilíbrio. |
| `dados/` | Regras de competição, modos, metas, sons e universos em JSON, não no código. |
| `src-tauri/` | Aplicativo desktop (Rust), gravação das carreiras e instalador. |

Toda aleatoriedade passa por um gerador com semente: a mesma semente produz o mesmo resultado, o que deixa os testes determinísticos.

## Rodar

```bash
npm install
npm test                 # testes (Vitest)
npm run typecheck        # checagem de tipos
npm run lab:partidas     # milhares de partidas comparadas com faixas de referência
npm run app:dev          # abre o aplicativo desktop (precisa do Rust instalado)
npm run app:instalador   # gera o instalador
```

O histórico de decisões está em [`documentacao/decisoes.md`](documentacao/decisoes.md). Os sons de interface `confirma` e `aviso` vêm do [Kenney Interface Sounds](https://github.com/Calinou/kenney-interface-sounds) (CC0); os outros foram sintetizados para o jogo. Coordenadas das cidades: [Wikidata](https://www.wikidata.org) (CC0). Altitude: Copernicus DEM pela [Open-Meteo](https://open-meteo.com) (CC BY 4.0).

Feito por Nícolas Regauer de Souza.
