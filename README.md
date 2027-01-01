# Mandante

Jogo de carreira no futebol para Windows. Você assume um clube e cuida de tudo: time, tática, contratações, dinheiro e diretoria. Funciona sem internet.

![Partida ao vivo](imagens/partida.png)

**[Baixar a pré-versão 1.0 para Windows](https://github.com/Regauer/mandante/releases/tag/v1.0.0-beta.1)**

O instalador não é assinado e o Windows pode avisar na primeira vez. Clique em **Mais informações** e depois em **Executar assim mesmo**.

Os 1.163 clubes e 27 mil jogadores são inventados. Nas seleções, só o nome do país é de verdade.

## Em campo

A partida é vista de cima, com os 22 jogadores se movendo por conta própria. Dá para mudar a tática, gritar com o time, trocar jogador e bater os pênaltis.

| | |
|---|---|
| ![Escalação e tática](imagens/tatica.png) | ![Disputa de pênaltis](imagens/penaltis.png) |
| Arraste os jogadores para montar o time | Escolha o canto, a altura e o jeito de bater |

![Mesa do técnico no intervalo](imagens/intervalo.png)

No intervalo e nas pausas, tudo fica numa mesa só: reservas, campo, tática, jogadas e o que dizer no vestiário.

- Cinco modos de jogo, doze táticas prontas e dezessete jogadas combinadas
- Todos os atributos pesam no resultado, do reflexo do goleiro à concentração do zagueiro
- Chuva, calor, altitude e gramado mudam o jogo, se você quiser
- O adversário também troca a tática no meio da partida, e cada rival tem o seu jeito de sair jogando, marcar e atacar

## Na carreira

| | |
|---|---|
| ![Painel do clube](imagens/painel.png) | ![Negociação de contrato](imagens/contrato.png) |
| Próximos jogos, objetivos e dinheiro | Contrato conversado com o empresário |
| ![Treino](imagens/treino.png) | ![Mercado](imagens/mercado.png) |
| Plano da semana e treino individual | Olheiros, propostas e empréstimos |

- Ligas de dezenas de países, com acesso e rebaixamento
- Estaduais, copas, torneios continentais e mundial de clubes
- Convite para treinar uma seleção sem deixar o clube
- Pré-temporada com torneios e amistosos que dá para jogar, valendo dinheiro
- Categorias de base, obras no estádio e comissão técnica
- Artilheiros, assistências e médias de cada campeonato, com prêmios no fim da temporada
- Olheiros que procuram joias, e jovens que podem crescer muito acima do esperado
- Diretores e empresários com jeitos diferentes de negociar
- Marcas de cada jogador no clube, craque e técnico do mês, revanche e despedida de ídolos
- Quando você domina a liga, um rival monta o time para te parar
- Patrocinadores inventados, com logo próprio, na camisa e nas placas do campo

## A simulação de partida, à parte

A pasta [`simulacao/`](simulacao) traz só o código da partida, com uma demonstração que abre no navegador. É o melhor lugar para entender como os jogadores se movem.

[![Demonstração da simulação](imagens/simulacao.png)](simulacao)

## Código

TypeScript, React e Tauri.

| Pasta | O que tem |
|---|---|
| `src/nucleo` | As regras do jogo, sem tela nenhuma |
| `src/aplicacao` | Carreira, mercado, finanças e competições |
| `src/interface` | As telas |
| `src/laboratorio` | Simula milhares de partidas para acertar o equilíbrio |
| `dados` | Regras, modos e o mundo inventado, em JSON |
| `simulacao` | A partida separada do resto |

```bash
npm install
npm run dev            # abre no navegador
npm test
npm run app:instalador # gera o instalador (precisa do Rust)
```

A mesma semente gera sempre o mesmo resultado, então dá para repetir qualquer partida.

## Direitos

© 2026 Nícolas Regauer de Souza. [Todos os direitos reservados](LICENSE). Você pode baixar o jogo, jogar e ler o código. Para copiar, modificar ou usar em outro projeto, peça autorização. Vídeos e transmissões do jogo estão liberados. As [bibliotecas](TERCEIROS.txt), os sons e os dados de terceiros seguem as licenças de cada autor.

## Créditos

Cidades: [Wikidata](https://www.wikidata.org) (CC0). Altitude: [Open-Meteo](https://open-meteo.com) (CC BY 4.0).

Sem ligação com clubes, ligas, federações ou outros jogos.

Feito por Nícolas Regauer de Souza.
