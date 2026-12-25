# Teste em equipe do Mandante

Plano para a manhã de 25/12/2026, 6h. O objetivo é decidir com o dono do projeto o que falta para o jogo ficar pronto. **Ninguém altera o jogo nesta etapa: só testa, mede, pesquisa e escreve.**

## Regras

- Ler antes: `CLAUDE.md`, `documentacao/decisoes.md` (principalmente 23 a 25/12) e a memória do projeto. Não propor de novo o que já foi decidido ali.
- Preferências do dono: pouco texto na tela, explicação ao passar o mouse, jogo corrido, simulação realista sem perder a diversão. Goleadas ficam como estão. Clima e altitude só como opção.
- As carreiras em `%APPDATA%\com.mandante.simulador\saves` são de verdade. Não abrir para gravar, não apagar, não copiar por cima.
- Usar só carreiras novas de teste, no navegador de desenvolvimento (`preview_start` com `interface-dev`, porta 1420). A aba `seed` é do dono. Cada testador usa a própria aba ou um navegador sem janela, com perfil próprio.
- Nada é publicado, enviado ou baixado. Pesquisa na internet é só leitura, sem dados pessoais.
- Não sobrecarregar o computador: no máximo três testadores ao mesmo tempo, e só um laboratório pesado por vez.
- Todo problema precisa de prova: passos para repetir, print ou número. Separar "vi acontecer" de "acho que".

## Testadores

| # | Quem é | O que testa a fundo |
|---|---|---|
| 1 | Novato | Primeira hora: menu, nova carreira, guia, achar as coisas sem ajuda. Conta cliques para as 15 tarefas mais comuns |
| 2 | Treinador | Escalação, arrastar e soltar, banco, táticas, jogadas, treino, base, cansaço e lesões |
| 3 | Diretor | Mercado, olheiros, propostas, empréstimos, contratos, pré-contrato, conversas, finanças e diretoria |
| 4 | Torcedor na partida | Partida ao vivo em 1x a 5x, câmera, narração, pênaltis, substituições, gols, curvas, replay e resultado |
| 5 | Veterano | Três temporadas seguidas: calendário, copas, datas de seleções, prêmios, acesso, demissão, seleção, idade e evolução |
| 6 | Designer | Todas as abas em 1100x700, 1440x900 e 1920x1080: hierarquia, textos cortados, contraste, teclado, janelas que abrem e fecham, animações |
| 7 | Analista | Laboratórios: gols, posse, chutes, cartões, tabela final, valores, salários, evolução e desempenho, contra números reais com fonte |
| 8 | Mundo inventado | Mandante Livre: nomes, escudos, olheiros, e se é divertido sem conhecer ninguém |
| 9 | Diversão | Se o jogo prende. Primeiros 10 minutos, vontade de jogar "só mais um dia", metas curtas e longas, surpresas, recompensas, histórias que o jogo cria, repetição e momentos parados. Pesquisa o que faz jogos de carreira viciarem (ciclo de jogo, estado de fluxo, recompensa variável, "one more turn"), o que o Mandante tem de único e o que falta. Nada de truque que canse ou engane quem joga |

## Pesquisa

Comparar com Football Manager, FIFA/EA FC (carreira), Brasfoot, Elifoot, Championship Manager 01/02 e jogos de carreira de celular. Buscar o que os jogadores elogiam e reclamam em análises e fóruns. Citar as fontes. Não copiar notas de jogadores nem texto de outros jogos.

## Relatório

Salvar em `documentacao/relatorio-teste-equipe.md`, em português simples, nesta ordem:

1. Resumo de meia página: o jogo está pronto? O que mais pesa?
2. Bugs, do mais grave ao mais leve, com passos e prova.
3. O que mudar: tela, funções, estatísticas, motor, equilíbrio.
4. O que adicionar, com o motivo, a fonte e o tamanho do trabalho (pequeno, médio, grande).
5. O que tirar ou simplificar.
6. Lista de decisões para o dono, cada uma com uma recomendação.
7. O que não deu para testar.

O coordenador confere cada bug antes de pôr no relatório e junta os repetidos.
