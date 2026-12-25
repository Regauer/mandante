# Simulação de partida

Todo o código que move os 22 jogadores e a bola, separado do resto do Mandante. Roda no navegador.

![Partida em andamento, com as linhas táticas à vista](../imagens/simulacao.png)

```bash
npm install
npm start
```

Troque a formação, o modo de jogo, a pressão e a linha dos dois times durante a partida. `?semente=12` no endereço repete sempre o mesmo jogo.

## Como funciona

São duas partes que rodam juntas.

O **motor** decide o que acontece: passe certo ou errado, desarme, falta, chute, gol. Ele usa os atributos de cada jogador e a tática, nunca o nível geral.

A **cena** mostra isso acontecendo. Entre um lance e outro, cada jogador decide sozinho para onde correr, quem marcar e para quem tocar. Quando o motor marca um chute, a cena leva a bola até lá e o jogador finaliza.

| Arquivo | O que faz |
|---|---|
| [`motor.ts`](src/nucleo/motor-partidas/motor.ts) | Os 90 minutos, lance a lance |
| [`parametros.ts`](src/nucleo/motor-partidas/parametros.ts) | Os números que equilibram o motor |
| [`cena.ts`](src/interface/partida/cena.ts) | Movimento dos jogadores e da bola: marcação, passe, corrida, bola parada |
| [`condutor.ts`](src/interface/partida/condutor.ts) | Liga o motor à cena e cuida do relógio |
| [`corpo.ts`](src/interface/partida/corpo.ts) | Transforma atributos em velocidade, arranque, domínio e visão |
| [`cabeca.ts`](src/interface/partida/cabeca.ts) | Quanto vale cada ideia de passe para quem está com a bola |
| [`desenho.ts`](src/interface/partida/desenho.ts) | Desenha o campo, os botões e as linhas táticas |
| [`tatica/`](src/nucleo/tatica) | Formações, jogadas combinadas e ordens |
| [`demo.ts`](src/demo/demo.ts) | A página desta demonstração |

## Usar em outro projeto

```ts
const cena = new Cena(times);
const condutor = new Condutor(partida, cena, ganchos);

cena.passo(1 / 30);
condutor.passo(1 / 30);
pintor.desenhar(cena, 1 / 30);
```

O [`demo.ts`](src/demo/demo.ts) mostra como montar os times e o que passar em cada um.

## Autor

Nícolas Regauer de Souza. Faz parte do [Mandante](https://github.com/Regauer/mandante). [Todos os direitos reservados](../LICENSE).
