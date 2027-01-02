# Registro de decisões

| Data | Decisão | Por quê | Descartado |
|---|---|---|---|
| 2026-12-09 | Tecnologia: TypeScript + Tauri v2 + React | Recomendação do documento (cap. 25); instalador pequeno; confirmado pelo usuário | Electron (pesado), C# (linguagem nova) |
| 2026-12-09 | Somente aplicativo desktop; sem versão de navegador | Pedido explícito do usuário | Web app |
| 2026-12-09 | Papel do jogador: Gestor total | Cap. 7.1; usa todos os sistemas | Treinador/Presidente (modos futuros) |
| 2026-12-09 | Escala 1–100 interna, exibida 1–20 | Cap. 10.4 | — |
| 2026-12-09 | Grade do motor 12 × 8 zonas | Cap. 11.1; ajustar com o laboratório | — |
| 2026-12-09 | Gerador pseudoaleatório mulberry32 com estado de 32 bits salvo no save | Rápido, determinístico, estado serializável | Math.random |
| 2026-12-09 | Saves da v0.1 em JSON gravado pelo Rust (gravação atômica + 3 cópias de rodízio) | Simples para o MVP; o estado inteiro fica em memória (cap. 25.3) | SQLite entra quando houver histórico grande (fase 10) |
| 2026-12-09 | UI em React | Ecossistema grande, bom com IA; interface densa de tabelas | Vanilla TS, Svelte |
| 2026-12-09 | Características de estilo de jogo (14) mudam posicionamento, escolhas e duelos no motor | Pedido do usuário: a função do jogador importa, não só o geral | Só atributos |
| 2026-12-09 | Altura e peso alteram atributos físicos e aéreos na geração (`aplicarFisico`) | Pedido do usuário | Físico só decorativo |
| 2026-12-09 | Build do Rust em pasta curta (`src-tauri/.cargo/config.toml`) | Limite de 260 caracteres do Windows quebrava o linker | — |
| 2026-12-09 | Três modos de jogo (Realista total, Equilibrado, Dinâmico) em `dados/modos.json`, copiados para o save | Pedido do usuário: atender quem conhece muito e quem conhece pouco de futebol | Um único nível |
| 2026-12-09 | O modo muda só a vida do gestor (diretoria, caixa, receitas do próprio clube, pedidos salariais, lesões, olheiro); o mundo gerado é o mesmo | Mesma semente ⇒ mesmo mundo em qualquer modo; IA não recebe vantagem | Mudar força dos adversários |
| 2026-12-09 | "Neblina do olheiro": no Realista os números de jogadores de outros clubes têm erro fixo por temporada (até ~2 pontos na escala 1–20) | Informação incompleta como no futebol real; o erro não muda a cada clique | Esconder atributos |
| 2026-12-09 | Tela de rodadas com todos os resultados da competição | Mostra que todos os jogos são simulados de verdade | — |
| 2026-12-10: Reputação do clube pelo elenco | Reputação = 70% força real (média do GER dos 18 melhores) + 30% tamanho histórico. Clube grande com elenco fraco perde reputação, e vice-versa. | — |
| 2026-12-10: Empréstimos e falência | Banco empresta até ~8 receitas mensais menos o que já se deve (prazos 12–60 meses, juros do modo). Caixa abaixo de 4 receitas mensais negativas = insolvência: Realista dá 2 avisos e depois encerra a carreira; Equilibrado tem 1 resgate por temporada (com queda de confiança); Dinâmico renegocia sozinho. Clubes da IA sempre renegociam. | — |
| 2026-12-10: Diretoria adaptativa | Nos modos Equilibrado e Dinâmico a diretoria/comissão avisam (no máximo a cada 60 dias por tema) sobre folha acima do limite, projeção de caixa e pressão por resultados. No Realista não há conselhos. | — |
| 2026-12-10: Aporte do gestor | Na escolha do primeiro clube, aporte opcional (1, 5, 10, 50, 100 mi ou valor livre) entra no caixa e fica registrado na carreira. | — |
| 2026-12-10: Mercado de transferências | Janelas 10/jan–7/abr e 1/jul–2/ago (dados/mercado.json). Preço pedido = valor de mercado × importância no elenco (peça-chave 1,55; titular 1,25; reserva 1,0; fora dos planos 0,78) × momento (forma e moral, ±15%) × perfil do clube. A tela mostra importância, momento, postura e uma faixa de preço com o erro do olheiro. Três propostas baixas irritam o clube na janela. Compra parcelada: 40% de entrada e 12 parcelas. | — |
| 2026-12-10: Propostas recebidas | Cada proposta da IA tem interesse (baixo/médio/alto) pela carência na posição e dinheiro do comprador; o interesse define o teto oculto e quantas contrapropostas o comprador aceita. Recusar uma proposta de interesse alto pode trazer o clube de volta com oferta melhor em 3–7 dias. | — |
| 2026-12-10: Rumores na imprensa | Negócios grandes entre clubes da IA (≥ R$ 2 mi ou comprador de reputação ≥ 65) aparecem antes como boato; depois de ≥ 3 dias viram contratação (80%) ou esfriam. Também há boatos falsos ocasionais e rumores de interesse pelos jogadores do gestor antes da proposta. | — |
| 2026-12-10: Pedidos da diretoria | 10 modelos de metas (dados/pedidos.json) criados na janela, no início da temporada e em crises; no máximo 3 abertos; recompensa/penalidade de confiança. Desligados no modo Casual. | — |
| 2026-12-10: copa nacional | Mata-mata de jogo único com pênaltis, mando do clube de menor reputação. Entram os clubes das Séries A–C; o chaveamento usa a maior potência de 2 e começa na fase correspondente (64 clubes = 1ª fase). | — |
| 2026-12-10: Economia das divisões baixas | Salário de referência cai mais rápido abaixo de geral 58 (C e D pagam R$ 3–25 mil). Custo de estrutura limitado a 22% da receita. IA com caixa acima de 4 receitas mensais investe 20% do excedente em CT/base; o gestor pode investir pela tela de Finanças. | — |
| 2026-12-10: Potencial dinâmico | Mensal, só até 24 anos e com pelo menos 2 jogos no mês: média ≥ 7,4 sobe o teto (mais forte aos 19–21), média ≤ 6,2 reduz. Limite em relação ao teto original: +22 (≤19), +16 (≤21), +8 (≤24) e −6. Sem minutos, nada muda. Versões mais generosas inflavam a liga (jogadores 70+ de 95 para 150 em 5 temporadas). | — |
| 2026-12-10: Custos operacionais | Todo clube paga 12% da receita recorrente (TV, patrocínio, sócios) em custos operacionais e impostos; a IA só investe em estrutura até reputação + 8. | — |
| 2026-12-10: Tática desenhada | O gestor arrasta jogadores no campo; a posição (x, y) vai direto para o motor e a função (LD, VOL, PE etc.) é deduzida do lugar. Até 6 táticas salvas. | — |
| 2026-12-10: Partida ao vivo | Reprodução dos eventos já simulados (não altera o resultado): narração, 22 botões que acompanham a bola (estilo futebol de botão), pausa no intervalo, velocidades 1–8×. Preleção antes do jogo mexe na moral. | — |
| 2026-12-10: Modos | Casual (sem demissão no meio da temporada, sem pedidos, finanças simplificadas), Dinâmico, Equilibrado, Realista e Personalizado (alavancas). Guia para iniciantes opcional em 7 passos. | — |
| 2026-12-10: Conquistas e prêmios | 26 conquistas (dados/conquistas.json), recordes do gestor, melhor em campo, prêmios de fim de temporada (craque, artilheiro, garçom, revelação, goleiro, seleção) e sala de troféus. | — |
| 2026-12-10: Visual | Paleta "noite de estádio" (azul-noite, placar âmbar, refletor ciano) no lugar do verde; animações curtas e respeito a prefers-reduced-motion. | — |
| 2026-12-10: Desempenho | Índice de jogadores por clube com invalidação explícita em toda mudança de clube; temporada completa com 160 clubes e ~4.300 jogadores simula em ~11 s no laboratório. | — |
| 2026-12-10: Calendário | Correção de travamento: com mais rodadas que domingos, o sorteio das quartas-feiras repetia datas e uma rodada ficava sem dia (fim de temporada NaN, carreira presa). Agora cada domingo empresta no máximo uma quarta e, se faltar data, o calendário estende; partidas sem data nunca entram. | — |
| 2026-12-10: Balanceamento | Excedente de caixa da IA (acima de 3 meses de receita) perde 15%/mês em luvas, comissões e premiações; evolução dos jovens mais lenta (3–5 anos até o auge); declínio mais forte depois dos 30; subida de potencial mais difícil para quem já tem teto alto. Laboratório: 70+ estabiliza (~110 no fictício, ~80 no real), caixa da Série A para de crescer sem limite. | — |
| 2026-12-10: Lesões | Além das lesões no lance (graves com peso reduzido a 80%), lesões leves por desgaste depois de cada jogo: chance cresce com jogos nos últimos 7 dias, condição abaixo de 70%, idade 31+ e propensão. Laboratório: ~4 lesões por clube/temporada (metade por desgaste), graves ~1 a cada 11 temporadas por clube, média 11 dias. Para encurtar: tratamento intensivo (uma vez por lesão, −25% dos dias, até 12, custo ligado ao salário) e liberar antes da alta (≤3 dias restantes, volta com 62% de condição e 22% de risco de recaída). Painel avisa quem está em risco por desgaste. | `dados/lesoes.json` |
| 2026-12-10: Marca e hub | Nome "Mandante Football Manager". Emblema redesenhado em vetor a partir da logo do usuário (escudo verde/dourado, coroa, bola, seta e barras) em `src/interface/logo.tsx` e `src-tauri/icone.svg` (ícones gerados com `tauri icon`). Tela inicial virou hub: Continuar a última carreira em destaque, lista das outras, resumo do que há no jogo. | — |
| 2026-12-10: Instalador | `npm run app:instalador` gera o NSIS e monta `Instalador/` (só a versão atual + LEIA-ME). Saves ficam em %APPDATA%\com.mandante.simulador\saves e sobrevivem a reinstalações. | `ferramentas/instalador/` |
| 2026-12-10: Lesões mais leves | Lesões no lance: chance −36% e tipos mais curtos (média 8,6 dias; >20 dias em ~2%). | `parametros.ts`, `universo.json` (lesoes) |
| 2026-12-10: Barganha | Clube vendedor guarda pedido e piso (fatores em `dados/mercado.json` → barganha); acima do piso cede ao meio-termo, abaixo baixa um pouco; paciência limitada. | `src/nucleo/mercado/valor.ts` |
| 2026-12-10: Salários e orçamento | Salário inicial pelo GER real do jogador (não pelo alvo). Renovação: 31+ aceita até −30%. Diretoria define verba de transferências por temporada (50% do caixa + ~3 meses de receita, ajustado pela reputação); compras pesam entrada + parcelas que vencem na temporada; 60% das vendas voltam à verba; remanejamento verba↔folha (R$ 1 mi = R$ 1 mi/24 por mês); reforço de verba uma vez por janela, conforme confiança e caixa. Plano de pagamento livre (entrada 0–100%, 1–36 parcelas, opção de começar na próxima temporada); o vendedor avalia pelo valor presente. Empréstimo de 6 a 72 meses, valor digitável. | `valor.ts`, `jogo.ts`, `transferencias.ts`, `negociacao.tsx`, `telas.tsx` |
| 2026-12-10: Simulação rápida | Jogos entre dois clubes estrangeiros usam simulação estatística (Poisson pela força dos titulares) no formato do motor; jogos com clube brasileiro usam o motor completo. Temporada com o mundo todo: ~1 min. | `src/nucleo/motor-partidas/rapido.ts` |
| 2026-12-10: copa continental principal e segunda copa continental | 32 clubes cada: 8 grupos de 4 (ida e volta; terças/quintas, março a maio), 2 por grupo às oitavas, mata-mata em jogo único (agosto a novembro). Vagas: BRA 7 (G6 + campeão da copa nacional) / 6; ARG 7/6; URU, CHI 3/4; COL, ECU, PAR, PER 3/3; campeão da copa continental principal garante vaga. Primeira temporada pela reputação. Sorteio em potes, evitando mesmo país no grupo quando possível. | `jogo.ts` (montarContinentais, definirVagasContinentais) |
| 2026-12-10: Modo carreira | Plano de desenvolvimento por jogador (foco numa das 6 categorias: +80% nela, −30% no resto; ou aprender nova posição: familiaridade sobe por mês). Categorias de base do clube do gestor separadas do elenco (geração anual + olheiros mensais, máx. 12, liberação aos 19; promoção manual, ou automática se o elenco ficar abaixo de 18). Menu em grupos com ícones; painel central; tela Diretoria com objetivos, pedidos, copas e finanças. | `evolucao.ts`, `jogo.ts`, `src/interface/{painel,base,diretoria,plano,icones}.tsx` |
| 2026-12-10: Estaduais dão vaga na copa nacional | 64 vagas: Série A + campeão de cada estadual e os primeiros da primeira fase (ceil(clubes/4); estadual 4, estadual 3, estaduais de 3 clubes 1) da temporada anterior + Série B e C por reputação até completar. Primeira temporada: como antes (A, B e C por reputação). Estadual não dá acesso a divisão nacional (todos os clubes do pacote já estão em A–D). | `jogo.ts` (definirVagasCopaBrasil, ordemCopaBrasil), `copas.json` |
| 2026-12-10: Mundo completo | 41 ligas: + Bélgica, Escócia, Áustria, Suíça, Grécia, Tchéquia, Dinamarca, Croácia, Ucrânia, Polônia (confederação), Japão, Coreia, Catar, Emirados (AFC), Egito, Marrocos, Tunísia, África do Sul (CAF), Austrália (representa a Oceania; simplificação), MLS e Liga MX (CNOR). Só primeiras divisões; elenco até 24 nas ligas menores. ~21,5 mil jogadores; temporada ~80 s; save ~40 MB. | `ligas.json`, `importar-ligas.mjs` |
| 2026-12-10: Copas continentais por dados | `dados/continentais.json`: copa continental principal, segunda copa continental, copa europeia principal, segunda copa europeia e terceira copa europeia (32 cada, 8 grupos de 4, mata-mata em jogo único). Vagas por país pela tabela da liga principal; prioridade dentro da confederação; campeão da copa principal defende o título; campeão da copa nacional numa vaga brasileira da copa continental principal. | `jogo.ts` |
| 2026-12-10: Mundial e Intercontinental | `dados/mundiais.json`: em 1º de dezembro, Mundial de Clubes (a cada 4 anos a partir de 2029; 32 clubes: confederação 12, confederação 6, AFC/CAF/CNOR 4, OFC 2; campeões continentais dos últimos 4 anos + campeões/maiores das ligas principais; máx. 2 por país) ou Intercontinental (campeão europeu, sul-americano e os 2 melhores campeões das outras confederações; semifinais e final). A temporada só fecha depois da final. | `jogo.ts` (verificarTorneiosFifa) |
| 2026-12-11: Gestor também diretor | O gestor define em Finanças a verba de contratações da temporada (até caixa + 6 meses de receita) e o limite da folha (30% a 160% da receita mensal). A diretoria só alerta quando a verba passa do caixa ou a folha passa da receita. | `jogo.ts` (definirOrcamento, limitesOrcamento) |
| 2026-12-11: Caixa positivo e dívidas | Toda carreira começa com caixa positivo (0,8 a 3 meses de receita); ~55% dos clubes sem dívida real ganham uma dívida histórica moderada (3 a 12 meses de receita). Na virada de temporada, caixa negativo vira dívida parcelada (a temporada começa no azul). No clube do gestor: ritmo de pagamento (mínimo ½, normal, acelerado 2×), amortização a qualquer hora; parcela sem caixa não é paga e acumula juros + multa de 2% (3 atrasos seguidos custam confiança). | `jogo.ts`, `telas.tsx` |
| 2026-12-11: Mercado e partida ao vivo | Filtros de GER mínimo e máximo e por time (nome digitado); escudos maiores. Partida ao vivo em 1x: ~4 s por minuto de jogo (≈6 min a partida), ao menos 0,35 s por lance; botões deslizam no tempo do lance. | `mercado.tsx`, `aovivo.tsx` |
| 2026-12-22: Partida ao vivo autônoma | A cena deixou de seguir a lista de passes do motor. Com a bola rolando, os 22 decidem sozinhos (opções de passe por tempo de interceptação, mapa de ameaça, linhas de apoio, bloco compacto, corridas nas costas, impedimento); o motor só impõe posse, desarmes, faltas, chutes e gols. Ideias (sem código copiado) de tiki-tech e Simple Soccer. Relógio MM:SS acompanha 1x/2x/3x. Entre os lances o jogo segue rolando. | `src/interface/partida/cena.ts`, `src/laboratorio/cena.ts` |
| 2026-12-22: Dificuldade de contratar | Não existe mais "não quer vir": 6 níveis pela distância entre jogador e clube; o nível define salário e luvas. Pesam fama (auge da carreira), anos de casa, poucas trocas de clube e jogar no rival da cidade. | `src/nucleo/mercado/dificuldade.ts`, `dados/mercado.json` |
| 2026-12-22: Olheiros | O mercado abre só com os achados dos olheiros (missão automática = necessidades do elenco, ou posição e tipo escolhidos). Todo clube já vem com um; até 3, com salário mensal. Sem olheiro nem pesquisa, a lista fica vazia. Indicações de empréstimo também dependem deles. | `src/nucleo/mercado/olheiro.ts`, `src/aplicacao/olheiros.ts`, `dados/olheiros.json` |
| 2026-12-22: GER da temporada atual | Depois do nível de carreira, ajuste de −4 a +4 por gols+assistências/90, minutos, campanha do clube e tendência do valor, sempre contra o esperado para GER, posição e liga (dados públicos da ESPN, com copas e estaduais para os clubes da Série A). O auge só conta até onde o valor de mercado atual confirma. | `ferramentas/pacote-real/fase-atual.mjs` |
| 2026-12-22: Configurações e salvamento | Tela de configurações (básicas e avançadas) no menu e na carreira, guardada em `mandante-config`. Salvamento automático a cada partida, semana ou mês, com a hora à vista; sempre salva ao sair e na virada. | `configuracoes.tsx`, `preferencias.ts` |
| 2026-12-22: Física pela altura | Muito altos perdem agilidade, equilíbrio e arrancada, com teto por altura. | `src/nucleo/gerador/jogador.ts` |
| 2026-12-22: Técnicos da IA e copas | Técnicos da IA poupam antes de decisões e mudam formação e escalação. Copas da CAF, AFC e Concacaf dão vaga no Mundial de Clubes (caminho testado com clube sul-africano). | `src/nucleo/tatica/tecnico.ts`, `dados/continentais.json` |
| 2026-12-22: Entrada do jogo | Menu inicial só com ações (Continuar em destaque, Nova, Carregar com apagar, Jogo rápido, Configurações, Sair). Nova carreira em 4 passos: Você (história com talento real e estilo de jogo), Dificuldade (modo pronto + 8 ajustes simples + ajuste fino), Começo (escolher clube ou receber propostas, aporte, guia, salvamento) e Clube (país, liga, busca, ordem, sorteio e ficha com o botão sempre visível). | `inicio.tsx`, `nova-carreira.tsx`, `escolha-clube.tsx`, `src/aplicacao/comeco.ts`, `dados/inicio-carreira.json` |
| 2026-12-22: Um arquivo por carreira | Duas carreiras com o mesmo nome de gestor gravavam no mesmo arquivo. Cada carreira nova recebe um nome livre (`estado.arquivo`). | `persistencia.ts`, `App.tsx` |
| 2026-12-22: Grandes momentos | Cena curta para título, contratação (compra, livre e empréstimo) e balanço da temporada, detectada num ponto só ao comparar o estado antes e depois. Dá para deixar só títulos ou desligar. | `momentos.tsx`, `src/aplicacao/balanco.ts` |
| 2026-12-22: Cartões ao longo do jogo | 64% dos amarelos saíam no 1º tempo. A chance agora cresce de 0,35x para 1,5x até os 90 minutos; a média continua ~4,8 por jogo. | `motor.ts`, `parametros.ts` |
| 2026-12-22: Envelhecimento e forma | O GER cresce até os 26–29 anos, para no auge e cai conforme a posição (pontas primeiro; zagueiros e goleiros por último). A nota do mês dá ou tira até alguns pontos, que somem quando a fase passa. Potencial alto não é garantia: profissionalismo e consistência decidem quem vinga. Medido em 5 temporadas: média do mundo 60→59 e jogadores 85+ entre 170 e 209. | `dados/evolucao.json`, `evolucao.ts`, `src/laboratorio/evolucao.ts` |
| 2026-12-22: Metas da temporada | A meta da liga depende do elenco e do que aconteceu no ano anterior (subiu, quase caiu, foi campeão). Há metas extras e uma por copa disputada. Prêmio na hora e verba a mais no ano seguinte; o modo de jogo muda o tamanho do prêmio. | `dados/metas.json`, `metas.ts` |
| 2026-12-22: Desafios em três níveis | Todo mês: três comuns, um médio (dourado) e um difícil (vermelho), sem repetir os do mês anterior. | `dados/desafios.json`, `vivencia.ts` |
| 2026-12-22: Mundo inventado | Pacote com a mesma força, posições e idades, mas nomes, escudos, estádios e competições criados para o jogo. É o único que vai para o repositório público. Os nomes de copas em `dados/` são neutros; um pacote pode trocá-los (`nomesCompeticoes`). | `dados/universos/inventado`, `escudo-desenhado.ts` |
| 2026-12-22: Velocidade | Pacotes lidos só quando fazem falta (o código inicial caiu de 10,8 MB para 0,8 MB), salvar deixou de converter a carreira três vezes e o avanço dos dias ficou cerca de 40% mais rápido com resultados idênticos. | `pacotes.ts`, `App.tsx`, `overall.ts`, `transferencias.ts` |
| 2026-12-22: Notificações e notícias separadas | Notificações: "Importantes" (pede atenção ou decisão) e "Conselhos" (auxiliares e olheiros, calculados na hora, sem mexer na carreira). Notícias: "Jornal" e "Negócios e ofertas". Quem decide o destino é uma função só, que vale para carreiras antigas. | `src/aplicacao/conselhos.ts`, `caixa.tsx`, `noticias.tsx` |
| 2026-12-22: Movimento e avisos | Telas, barras, tabelas, data e dinheiro se movem só quando algo muda; recados novos aparecem no canto. Tudo desliga em Configurações. | `movimento.tsx`, `estilos.css` |
| 2026-12-22: Painel mais limpo | Objetivos num bloco só: do mês ou da temporada, uma linha cada. | `painel.tsx` |
| 2026-12-22: Instalador guiado (0.2.0) | Um arquivo só, em 4 telas (boas-vindas, pasta, copiando, pronto). Se já houver versão instalada, atualiza sem abrir o desinstalador. | `src-tauri/instalador/`, `ferramentas/instalador/` |
| 2026-12-23: Favoritismo e zebra | O mais forte vencia 93% dos jogos muito desiguais. Agora, acima de 7 pontos de atributo, uma fatia da vantagem (25% a 70%) deixa de valer conforme tática, mando, moral, cansaço e o dia. A força continua mandando: 76% nos jogos muito desiguais. O pré-jogo mostra a leitura. | `zebra.ts`, `parametros.ts` |
| 2026-12-23: Gols mais espalhados | O centroavante fazia metade dos gols (artilheiros com 70 no ano). Pontas, meias e laterais chegam mais à área. | `motor.ts`, `rapido.ts` |
| 2026-12-23: Descanso entre jogos | Cada confronto de copa escolhe o dia com folga para os dois times, e o estadual sai de perto do continental. Vale a partir da próxima fase ou temporada em carreiras antigas. | `copas.ts` |
| 2026-12-23: Rostos marcantes | Uma em cada quatro pessoas ilustradas tem moicano, cabelo colorido, tranças, barbão ou brinco. | `rosto.tsx` |
| 2026-12-23: Duas versões | Mandante (pacote completo, só para uso próprio) e Mandante Livre (mundo inventado, repositório público). São aplicativos separados, com carreiras separadas. | `ferramentas/instalador/` |
| 2026-12-23: Mando de campo alternado | O gerador da tabela deixava cada clube com meio turno seguido em casa. Agora são no máximo 3 jogos seguidos no mesmo mando, com teste. Ligas ainda não iniciadas em carreiras antigas são refeitas ao carregar. | `liga.ts`, `jogo.ts` |
| 2026-12-23: Falas com chance à vista | Preleção e gritos mostram a chance de dar certo e errado, marcam a recomendada e contam o resultado na hora. O efeito é pequeno (cerca de 1 ponto de atributo) e repetir a mesma fala cansa o grupo. | `dados/falas.json`, `falas.ts` |
| 2026-12-23: Evolução do geral à vista | A variação do GER na temporada e no último mês aparece ao lado do número em listas, cartões, ficha e pré-jogo. | `componentes.tsx` |
| 2026-12-23: Gols esperados corretos | O xG mostrado somava 3,0 por jogo para 2,2 gols. Agora os dois batem (1,22 por time) e a média subiu para 2,44 gols por jogo. | `motor.ts`, `parametros.ts` |
| 2026-12-23: Tática com ganho e preço | Cada escolha tática melhora uma coisa e piora outra, com pesos pequenos (perto de 2 pontos de chance de vitória): o elenco decide mais. O efeito aparece na tela de tática, ao vivo e no resultado. | `tatica/efeitos.ts`, `parametros.ts`, `lab/goleadas` |
| 2026-12-23: Metas depois do fim da temporada | Quem assume um clube com a temporada encerrada só recebe objetivos na virada do ano. | `metas.ts` |
| 2026-12-23: Fase de liga e vagas | Copas europeias com 36 clubes em tabela única e 8 rodadas; vagas por colocação e pelo título da copa nacional (15 copas de países). | `suico.ts`, `dados/continentais.json`, `dados/copas.json` |
| 2026-12-23: Mais divisões | Inglaterra com 4, Alemanha com 3 e segunda divisão em mais seis países, com acesso e queda. Times B ficam de fora porque não podem subir. Total de 1.085 clubes. | `ferramentas/internacional/aplicar-divisoes.mjs` |
| 2026-12-23: Clubes só de estadual | 64 clubes sem divisão nacional jogam o estadual e uma seletiva em grupos. O campeão de cada grupo e as melhores campanhas estaduais sobem para a Série D. | `seletiva.ts`, `dados/clube.json` |
| 2026-12-23: Características | 14 emblemas com desenho que lembra o nome. O bônus em campo é pequeno (até cerca de 1,5 ponto de chance de vitória quando o time inteiro tem a mesma). | `estilo-jogo.tsx`, `lab/caracteristicas` |
| 2026-12-23: Clássicos, obras e capitão | Rivalidade pesa na moral e na torcida, o estádio cresce com obra e prazo, e capitão e cobradores são escolha do técnico. | `clube.ts`, `especialistas.ts` |
| 2026-12-23: Seleções | 177 seleções com ranking, datas confederação, eliminatórias, torneios continentais e copa a cada quatro anos. O gestor treina uma seleção sem largar o clube, por convite, com negociação de início, duração e meta. As partidas ficam fora da lista do clube, e as telas recebem uma "vista" do jogo com a seleção no lugar do clube. | `selecoes.ts`, `selecao-carreira.ts`, `dados/selecoes.json` |
| 2026-12-23: Pausa para seleções | As ligas evitam as datas confederação e o grande torneio do continente quando cabe no calendário. Convocados desfalcam o clube e voltam cansados. | `liga.ts`, `selecoes.ts` |
| 2026-12-23: Cruzamento por baixo | 34% dos gols eram de cabeça. Agora parte dos cruzamentos certos vira finalização de primeira, e as cabeçadas ficam perto de 17%. A conversão caiu um pouco, para a média do primeiro ano não inflar. | `motor.ts`, `parametros.ts` |
| 2026-12-23: Datas sem choque | A busca por dia livre vai até 10 dias. Em quatro temporadas medidas, nenhum clube da Série A jogou em dias seguidos. | `copas.ts` |
| 2026-12-23: Diretoria coerente | A confiança tem teto quando o time está bem abaixo da meta na tabela. | `diretoria.ts` |
| 2026-12-23: Virada mais rápida | O índice de elencos era refeito a cada jogador que mudava de clube. A virada de temporada caiu de cerca de 20 s para 5 s com o mundo completo. | `jogo.ts` |
| 2026-12-23: Seleção só com convite | A área Seleção fica fora do menu, da busca e do botão Voltar até chegar um convite. O aviso chega em Notificações com o botão "Ver convite" e guarda a resposta. A área fecha quando não há convite, contrato acertado nem cargo. | `selecao-carreira.ts`, `navegacao.tsx`, `caixa.tsx` |
| 2026-12-23: Níveis do Brasil revistos | Valor de mercado, minutos e divisão puxam o GER com teto por divisão; até 23 anos com respaldo ganha margem de potencial. Estimativa própria, sem copiar nota de outro jogo. | `ferramentas/pacote-real/gerais-br.mjs` |
| 2026-12-23: Treino de posição e característica | Prazo pela distância entre as posições, pelo que o jogador já conhece, idade, profissionalismo e CT. Jogar na posição vale quatro dias. Lesão pausa. Vagas conforme o CT. | `treino.ts`, `aprendizado.ts`, `dados/aprendizado.json` |
| 2026-12-23: O relógio manda na partida | 1x são 10 s de jogo por segundo; 2x e 4x multiplicam relógio e jogadores. A bola rola solta com a posse do motor e só os lances que contam são encenados. Toda partida abre em jogo corrido. | `partida/condutor.ts`, `lab/condutor` |
| 2026-12-23: Manual tático interno | Cada formação tem um desenho para saída, criação, ataque e defesa. Tática e características mudam altura, pressão, apoio e corridas. Só orienta os movimentos na tela; o motor decide o resultado. | `tatica/manual.ts`, `dados/manual-tatico.json` |
| 2026-12-23: Modo de jogo | Equilibrado, toque de bola, pelas pontas, jogo direto e contra-ataque, para o gestor e para os técnicos adversários. Entre times iguais rendem de 1,31 a 1,43 ponto por jogo: muda o jeito, não há modo dominante. | `motor.ts`, `parametros.ts`, `dados/tecnico-ia.json`, `lab/estilos` |
| 2026-12-23: Notificações em tela cheia | Uma tela só, com seções ao lado (Entrada, Clube, Elenco, Negócios, Conselhos, Jornal), lista no meio e recado à direita. O que pede escolha vem primeiro; lidos com mais de 30 dias ficam escondidos. Pedido da diretoria não conta como resposta pendente. | `caixa.tsx`, `noticias.tsx`, `conselhos.ts` |
| 2026-12-23: Montar o time | Campo, banco e reservas com foto na mesma vista, tudo arrastável; desfazer; doze táticas prontas em dados, com detalhes só ao clicar. O banco pode ser escolhido. | `tatica.tsx`, `montagem.ts`, `dados/taticas-prontas.json` |
| 2026-12-23: Encaixe entre táticas | O modo de jogo rende mais ou menos conforme a linha e a pressão do adversário (de 0,87 a 1,10 na qualidade da chance). | `efeitos.ts`, `parametros.ts` |
| 2026-12-23: Sugestão nunca é a melhor | A comissão indica uma tática e uma escalação boas, não a ótima. Só o modo Casual entrega sempre a melhor; isso aparece apenas na escolha do modo. | `montagem.ts`, `jogo.pesoDaComissao` |
| 2026-12-23: Central do elenco | Lista e ficha completa lado a lado, com cinco visões de duas informações cada. Treino de posição fica na ficha. | `elenco.tsx`, `detalhes.tsx` |
| 2026-12-23: Quem compra de quem | Primeiro sorteia a região, depois o clube. Europa busca até 28 anos e paga por potencial; clube do país oferece menos; veterano pode preferir ficar; a partir dos 29 fica mais fácil repatriar. Ninguém compra acima do próprio nível. Dá para bloquear propostas. | `transferencias.ts`, `dados/mercado.json`, `lab/ofertas` |
| 2026-12-23: Pré-contrato e empréstimo | De julho em diante, quem está em fim de contrato assina de graça para o ano seguinte, com você ou com rivais. Clubes menores pedem reservas emprestados. | `pre-contrato.ts` |
| 2026-12-23: Insatisfação em três passos | Conversa, pedido para sair e lista de saída, com 60 dias entre um passo e outro e no máximo três por temporada. O negócio sempre passa pelo gestor. | `vestiario.ts`, `dados/vestiario.json` |
| 2026-12-23: Potencial reage até os 28 | Jogar muito bem levanta o teto (até 22 pontos aos 19 anos, 6 aos 28). Quem não tem fama e brilha quatro anos vai de 64 a 70. | `evolucao.ts`, `lab/trajetorias` |
| 2026-12-23: Três dias entre jogos | O jogo de liga muda de dia para dar descanso, fora das datas de seleções. Na pausa, quem fica no clube treina em dobro. | `copas.ts`, `treino.ts` |
| 2026-12-23: Uma régua de dinheiro | Caixa inicial e verba seguem receita e valor do elenco, iguais para todos; sobra, vendas e campanha pesam no ano seguinte. Dívida histórica só no modo realista ou por escolha. Verba e salário são um bolo só. Três meses de contas em ordem valem bônus. | `gestao.ts`, `dados/gestao.json`, `lab/verbas` |
| 2026-12-23: Comissão técnica | Seis cargos de 1 a 5 estrelas, contratados pelo gestor, que vão junto quando ele muda de clube. Clube pequeno tem mais figuras engraçadas. | `comissao.ts`, `dados/comissao.json`, `rosto.tsx` |
| 2026-12-23: Convites de seleção | O nível de treinador entra no prestígio. Declarar interesse em até três seleções aumenta a chance, sem garantir. | `selecao-carreira.ts` |
| 2026-12-23: Abertura, toques e cursor | Abertura de dois segundos sem som, que pode ser pulada. Toques curtos e baixos ao arrastar, aplicar e abrir. O cursor de clique é a mesma seta com contorno dourado. | `abertura.tsx`, `sons.ts` |
| 2026-12-23: Contrato em etapas | O empresário conversa sobre papel no time, depois tempo e por último salário. Só o sim abre a etapa seguinte. Sem valores prontos: ele reage à oferta, perde a paciência e, se a conversa acabar, só volta em dez dias. | `conversa-contrato.ts`, `dados/contrato.json` |
| 2026-12-23: Movimento medido contra um jogo real | A mesma conta sobre as posições dos 22 e da bola, num jogo real anônimo e no nosso: 36 medidas, de 14 fora da faixa para 8. Passo mais calmo, times que se movem durante o passe, goleiro adiantado que volta, bola que circula sem lance à vista e chute sem perigo só narrado quando vem colado. O que sobra vem de caberem 90 minutos em dez. Os dados ficam fora do projeto. | `cena.ts`, `condutor.ts`, `lab/partida-real` |
| 2026-12-23: Ordens individuais | Três assuntos por jogador (com o time atacando, com a bola, sem a bola), na tática ou ao vivo, cada uma com ganho e preço medidos. Colar em alguém é possível nos dois lados: o técnico rival também manda marcar o seu melhor. | `ordens.ts`, `dados/ordens.json`, `lab/ordens` |
| 2026-12-23: Leitura ao vivo | O auxiliar aponta até duas coisas que estão acontecendo (corredor, duelos, fôlego, craque solto, centroavante isolado). Sugere sem dizer a melhor resposta, salvo no Casual. | `leitura-partida.ts` |
| 2026-12-23: Corpo pelos atributos | Arranque, giro, domínio, passe, visão, marcação, posicionamento e fôlego de cada jogador guiam o movimento. O geral nunca é lido. | `partida/corpo.ts`, `lab/nivel` |
| 2026-12-23: Micromovimentos | Passo falso antes de correr nas costas, corrida em arco para não ficar impedido, domínio de costas, pausa depois do passe, abordagem que chega forte e freia, sombra no passe, linha que sobe no passe para trás, defensor que acompanha a corrida, postura de lado e olhada por cima do ombro. | `cena.ts`, `lab/micro` |
| 2026-12-23: Motor no ritmo real | Conferido com 1.744 lances anotados: passes por time de 287 para cerca de 490 (real 515), 2,2 passes seguidos (igual), 356 trocas de posse (igual). A qualidade pesa mais no mano a mano. Modos de jogo reequilibrados. | `motor.ts`, `parametros.ts`, `lab/motor-real` |
| 2026-12-23: Forma do time revista | Quem ataca não recua quando o time retoma; defendendo perto da área, um ou dois ficam adiantados; time mais comprido e largo; ninguém abre antes de ter certeza da posse. O volante cobre o lateral pego no ataque e o zagueiro segura a linha até ele chegar. Ritmo da volta depende do perigo. | `cena.ts`, `lab/movimento`, `lab/partida-real` |
| 2026-12-23: Passada de andar ou trotar (descartada) | Trocar o ritmo contínuo por duas passadas fixas piorou a medida (andando de 40% para 32%). O excesso de trote que resta vem do jogo inteiro caber em 10 a 15 minutos de tela. | `lab/partida-real` |
| 2026-12-23: Fluidez | Corpo gira com inércia, encontro empurra sem tranco, goleiro freia antes da rede e bola reposta some e surge. Conferido a 60 quadros por segundo e protegido por teste. | `cena.ts`, `lab/fluidez`, `fluidez.test.ts` |
| 2026-12-23: Reinício com corte | Depois do gol e do intervalo a imagem corta e os 22 já aparecem nos lugares, um instante antes do apito. Ninguém volta andando. | `cena.ts` (`saida`), `fluidez.test.ts` |
| 2026-12-23: Perder a bola tem motivo | O jogador tocava de propósito para o rival quando a posse precisava mudar. Agora só há desarme de quem está em cima, corte de passe que o rival alcança antes, lateral ou bola longa dividida. Bola rasteira no jogo corrido não atravessa ninguém. | `cena.ts` (`perda`, `comoPerde`, `cortar`), `lab/trocas` |
| 2026-12-23: Cada um no seu espaço | Dois companheiros não miram o mesmo lugar e o ataque tem alguém aberto dos dois lados. Colados: 11% dos instantes (real 14%). | `cena.ts` (`espalhar`), `lab/posicoes` |
| 2026-12-23: Jogadas coletivas | Quinze movimentos em grupo (ultrapassagem, saída de três, lateral por dentro, duplas, alas, escadinha, contra-ataque em três faixas, área ocupada…), cada um com gatilho, papéis, ganho e cobertura. Formação, modo de jogo e mentalidade mudam quais aparecem. Só orientam a tela. | `dados/jogadas.json`, `tatica/jogadas.ts`, `jogadas.test.ts`, `lab/taticas` |
| 2026-12-23: Sem a bola | Encaixe homem a homem na pressão alta, dobra no lado, zagueiro que retarda em inferioridade, balanço defensivo, quem perdeu aperta primeiro, marcador que chega junto com a bola, cobertura conforme o driblador e a zona, pressão que cai com o cansaço. | `cena.ts` (`semBola`, `organizar`) |
| 2026-12-23: Prova das táticas | Cada escolha do treinador tem uma lista do que deve causar no futebol, conferida no resultado e no movimento. | `lab/prova-taticas` |
| 2026-12-23: Placar, expulsão e acréscimos | Calibrados com 3.039 jogos do liga nacional: quem perde cria mais e tem mais a bola; um a menos marca perto de 40% menos e sofre cerca de 40% mais, e alguém recua para cobrir o lugar. Acréscimos dependem de gols, expulsões, lesões e do placar. | `motor.ts`, `parametros.ts`, `lab/contexto` |
| 2026-12-23: Perceber, decidir e executar | O passe sai com erro de direção e de força, maior sob pressão e para quem passa mal; quem recebe corrige a corrida depois. A pressão derruba mais o acerto. | `cena.ts` (`execucao`), `parametros.ts` |
| 2026-12-23: Saída longa para apertar | Com pressão alta ou jogo direto, às vezes a saída volta e vira bola longa para a lateral perto do gol rival, e o time sobe para apertar o arremesso. | `cena.ts` (`lancarParaApertar`) |
| 2026-12-23: Posse vista e posse contada | O que se vê em campo acompanha a posse do motor. | `condutor.ts`, `lab/reinicios` |
| 2026-12-23: Condições realistas opcionais | Chuva, calor, altitude, gramado e viagem mudam as partidas só quando a carreira (ou o jogo rápido) liga a opção; desligada, o motor é idêntico. Cada efeito diz se tem número publicado ou se é valor inicial a calibrar. Chuva fraca acelera a bola; chuva forte prende, trunca e leva a chutar de longe. Viagem só cansa: na Série A a distância não mudou os pontos do visitante. | `dados/condicoes.json`, `condicoes.ts`, `lab/condicoes` |
| 2026-12-23: Cabeça de cada jogador | O valor de cada ideia de passe (quebrar linha, tabela, terceiro homem, corrida, sair do lado cheio) depende de visão, domínio, passe e características. Quem lê bem toca de primeira. De costas, enxerga menos. | `partida/cabeca.ts`, `lab/criacao` |
| 2026-12-23: Desenho tático em campo | Linhas de quem defende e triângulos de quem tem a bola, com passe aberto em linha cheia e fechado em tracejado. Faz parte do jogo: não se desliga (decisão do autor). O único liga e desliga é o das condições realistas. | `desenho.ts` |
| 2026-12-23: Sem amontoado | O meio guarda a entrada da área em vez de entrar nela; conferido com o jogo real. | `cena.ts`, `lab/amontoado` |
| 2026-12-23: Lances que precisam ser vistos | Pênalti só depois de queda dentro da área; saída de bola é um passe obrigatório; goleiro recua assim que o rival tem a bola. | `cena.ts`, `lances.test.ts`, `lab/goleiro` |
| 2026-12-23: Empréstimo se negocia | Porcentagem do salário, taxa, opção de compra e vaga de titular, tanto no que sai quanto no que entra. O outro lado tem teto, sobe aos poucos e desiste. Se o jogador rende, o clube pode usar a opção no fim. | `negocios.ts`, `mesa-emprestimo.tsx`, `emprestimos.test.ts` |
| 2026-12-23: Partida assistida do início ao fim | Laboratório que roda o jogo inteiro em 1x e anota com o minuto tudo que parece errado. Achou e corrigiu: bola congelada no ar em cruzamento, goleiro entrando no gol com a bola, jogo seguindo fora do campo, escanteio perdido, cobrança engolida pelo outro time e cruzamento saindo do próprio campo. | `lab/assistir`, `assistida.test.ts` |
| 2026-12-23: Partida: chance clara vira chute | Quem está de frente para o gol chuta: o próximo chute do motor é antecipado quando é dele ou de alguém ao lado; sem chute à vista, o goleiro ou um zagueiro resolve. Bote tem consequência. Chute encenado só sai perto de onde o motor marcou (até uns 30 m). | `cena.ts`, `condutor.ts`, `src/laboratorio/olho.ts` |
| 2026-12-23: Linha de defesa e marcação | A última linha desliza 27% do que a bola anda na largura (partida real: lado da bola a lado oposto 21, 10, 2, −6 m). Cada atacante perto do gol tem um marcador. Zagueiro sem papel na jogada fica no lugar. | `cena.ts`, `src/laboratorio/zaga.ts` |
| 2026-12-23: Linhas táticas no campo | O desenho (linhas e triângulos) liga e desliga na partida, tecla L ou Configurações, e vem desligado. Os movimentos não mudam. | `desenho.ts`, `preferencias.ts` |
| 2026-12-23: Todos os atributos contam | Concentração, criatividade, trabalho em equipe, determinação, força, coordenação, comunicação e distribuição do goleiro entraram nas contas do motor. Conferência: `src/laboratorio/atributos.ts`. | `motor.ts`, `corpo.ts` |
| 2026-12-23: Expulsões no tempo certo | Alvo: 12% até os 30 minutos e 37% nos últimos 15 (RunRepeat, 19.985 jogos das cinco grandes ligas). Medido: 11% e 34%. | `parametros.ts`, `src/laboratorio/expulsoes.ts` |
| 2026-12-23: Treino que sobe o geral | Mais um tipo de treino individual: +1 no geral em semanas, com foco, limite por temporada conforme a idade e nota alta adiantando dias. Gráfico do geral mês a mês. | `treino.ts`, `aprendizado.ts`, `dados/aprendizado.json` |
| 2026-12-23: Contrato com pé no chão | Renovação pede aumento sobre o salário atual (6% a 50%); para trocar de clube, no máximo cerca de 1,3 a 2,3 vezes. O empresário diz quanto quer, cede a cada oferta melhor e só se irrita com oferta repetida. Anos somam ao contrato. Existe contrato sem multa. A conversa só fecha no ✕ e continua depois. | `conversa-contrato.ts`, `dados/contrato.json`, `src/laboratorio/pedidos-salario.ts` |
| 2026-12-23: Clube irritado | Volta a conversar em 6 dias, não mais na próxima janela. | `dados/mercado.json` |
| 2026-12-23: Objetivos e pedidos | Pedido cumprido conclui na hora. Objetivo da liga pesa menos (até −20 no fim, antes −35). Opção de só dar bônus, no começo da carreira ou em Clube, Diretoria. | `diretoria.ts`, `dados/inicio-carreira.json` |
| 2026-12-23: Menos texto na tela | Explicações viram balão ao passar o mouse (`dicas.tsx`). Cartões de tática só com o desenho. | `dicas.tsx` |
| 2026-12-23: Gerais fora da curva | Só os extremos do Brasil são puxados para a faixa que valor, idade e divisão indicam. Carreira salva recebe só a diferença (revisão 3). | `conferir-gerais.mjs`, `atualizar-pacote.ts` |
| 2026-12-23: Disputa de pênaltis jogável | Empate em mata-mata do seu clube abre a disputa: canto, altura, batida (colocada, forte, cavadinha), troca de cobrador e pulo do goleiro. Cerca de 3 em 4 entram. Dá para simular o resto. | `nucleo/competicoes/disputa.ts`, `partida/penaltis.tsx` |
| 2026-12-23: Plano da semana | Energia, equilibrado ou ritmo. Ritmo de jogo (0 a 100) sobe jogando e treinando forte e muda até 2 pontos nos atributos em campo; só no clube do gestor. | `dados/aprendizado.json`, `ritmo.ts`, `treino.ts` |
| 2026-12-23: Clássico e mata-mata | Motivar e incentivar têm até 96% de chance e valem 1,7 vez. | `dados/falas.json`, `falas.ts` |
| 2026-12-23: Liderança | Jogador real: idade, tempo de casa, nível e descrição de líder. Antes era quase sorteio. | `gerador/jogador.ts`, `especialistas.ts` |
| 2026-12-23: Data confederação livre | Nenhum jogo de clube fica em data confederação, nem final de estadual. Carreira salva é acertada ao abrir. | `copas.ts` |
| 2026-12-23: Imagens no instalador | Seleções, taças e estádios ficavam de fora do aplicativo montado. Conferir com `ferramentas/instalador/conferir-imagens.mjs` depois de montar. | `vite.config.ts` |
| 2026-12-23: Zebra na copa | Medido: time de Série A fora de casa contra um da 4ª divisão cai em 6% a 12% das vezes. Mantido. | `src/laboratorio/zebra-copa.ts`, `empates.ts` |
| 2026-12-23: escanteio sem salto | Escanteio marcado com a bola longe da linha vira lançamento cortado pelo zagueiro, e só então a cobrança. Saltos da bola: 1,7 por jogo para 0 (laboratório saltos, 20 jogos). | src/interface/partida/cena.ts |
| 2026-12-23: salvamento pelo caminho rápido | A política de segurança da janela bloqueava o canal direto com o Rust, e cada save de 40 MB ia pelo canal lento. Liberado só o canal do próprio aplicativo (ipc). | src-tauri/tauri.conf.json |
| 2026-12-23: taças à vista | A taça aparece na classificação, na final (painel e abertura), no chaveamento e na estante de títulos. Sem foto no pacote, continua o desenho. | src/interface/trofeu.tsx |


Fontes da simulação, uma a uma: [fontes-da-partida.md](fontes-da-partida.md).

Fontes dos movimentos (ideias, sem texto copiado): jogo de posição em [Spielverlagerung](https://spielverlagerung.com/2014/12/25/juego-de-posicion-under-pep-guardiola/), [Coaches' Voice](https://learning.coachesvoice.com/cv/positional-play-football-tactics-explained-guardiola-cruyff-manchester-city/) e [Breaking The Lines](https://breakingthelines.com/tactical-analysis/what-is-juego-de-posicion/); compactação e pressão em [The FA, a filosofia de Arrigo Sacchi](https://www.thefa.com/bootroom/resources/coaching/the-philosophy-of-arrigo-sacchi). Saída com três, triângulos, terceiro homem, tabela, ultrapassagem, virada, contrapressão e bloco de até 25 m saíram daí.

Dados da partida real: [Sample Game 1, Metrica Sports](https://github.com/metrica-sports/sample-data), anônimo. Para medir de novo: `npx tsx src/laboratorio/partida-real.ts <pasta com os csv> 4 linhas`.

## 24/12/2026 — Rodada grande de ajustes pedidos em jogo

**Equipe e treino**
- Banco segue a regra de cada competição (`dados/banco.json`); quem escolhe os reservas é o gestor, arrastando ou pela ficha.
- Veterano em boa fase segura o nível; sem jogar bem, cai (`evolucao.json`, bloco `veterano`).
- Posição aprendida rende como a original; em posição parecida o geral não cai e dá para treinar nela. Só atributos próprios da nova posição sobem, com teto, para não inflacionar.
- Base: garotos de 15 a 18, muitos de fora, com rosto desenhado (nunca foto de gente real) e ritmo rápido até 65.
- Comissão: fama (60% clube, 40% gestor) limita as estrelas; 20 dias entre contratações; seis meses para render tudo; escola que combina com a tática dá 25% a mais; gente nova cresce. Em carreira antiga, estrelas acima da fama descem ao teto e podem voltar com o tempo.

**Partida**
- Quem recebe livre, com a zaga batida, arranca para o gol; se um zagueiro cola, procura o passe. Nenhum chute é inventado: quem finaliza continua sendo decidido pelo motor. Medição: `lab/arrancada.ts`.
- Laterais ficam no seu lado (`lab/laterais.ts`).
- Troca por cansaço: sugerida na tela ou automática (`dados/trocas.json`). Ao pular para o resultado, o time do gestor também troca.
- O campo é desenhado direto na tela a cada quadro. A imagem guardada podia voltar vazia e deixar o gramado liso.

**Mundo**
- Carreira criada quando só havia clubes brasileiros ganha as ligas de fora ao abrir (`Jogo.completarMundo`). Jogos já passados são resolvidos pela simulação rápida. As copas da América do Sul entram com datas tardias se couberem antes das oitavas.

**Empréstimos e mercado**
- Quem está mais de 5 pontos acima dos onze melhores do time não vem emprestado.
- Valor por idade sem degraus. Pedido de aumento: um por temporada por jogador, no mesmo limite das outras conversas.
- Último dia da janela anda por horas.

**Telas**
- Finanças em abas com gráficos (caderno do caixa em `gestor.fluxo`; previsão só com o que já está combinado) e preço do ingresso com perda de público acima do preço justo.
- Notificações com foto, etiqueta e números em negrito. Jornal montado em `aplicacao/jornal.ts`: só notícia com peso, sempre com imagem.

## 24/12/2026 — Mercado de verdade: venda, contratos e quem está sem clube

- **À venda**: no dia seguinte chegam de 1 a 3 propostas de clubes diferentes, do nível do jogador (`dados/mercado.json`, bloco `vitrine`). Depois o interesse esfria. Quem está à venda não disputa o limite das ofertas espontâneas. A ficha mostra todas as ofertas.
- **Virada**: chance de renovar por importância (`dados/contrato.json`, bloco `virada`): titular 95%, opção 88%, reserva 70%, menos 9 pontos por ano a partir dos 33. Quem sai vai para a lista de sem clube, com o clube de onde veio.
- **Luvas** de quem está sem clube: de 1,5 a 3 salários.
- **Elenco** de até 50 jogadores, como no regulamento do liga nacional 2027.
- **Linha do gol**: sem gol no motor, a bola não aparece dentro da rede; com gol, ela faz a curva necessária e cruza entre as traves. Só desenho. Medição em `lab/linha-do-gol.ts`: 42 falsos gols em 12 jogos antes, nenhum em 16 depois.
- O mundo inventado não leva nenhum nome da lista de livres.

## 24/12/2026 — Mais mundo, joias e conversa (0.9.1)

**Mundo**
- **China, Chipre, Bulgária e Indonésia**: as ligas com mais brasileiros entre as que faltavam (32, 26, 24 e 67, contados em 24/12). Script: `internacional/ligas-extras.mjs`.
- **Copas nacionais** em todos os países com liga, menos México e Indonésia, que não têm uma disputada todo ano. Portugal, Escócia e Japão ganharam também a copa da liga. Campeão de copa leva vaga continental (`continentais.json`, `vagasPorCopa`). Logos e taças: `internacional/midia-copas.mjs`.
- Carreira que já tem ligas de fora recebe só as ligas novas que não dependem de acesso (`completarMundo`), nunca entre o fim da temporada e a virada.

**Joias**
- Nível e potencial de quem tem até 25 anos nas Séries A a D revistos pelo que jogou em 2026 (jogos, titularidade, gols e assistências) contra o titular comum da divisão: `pacote-real/joias.mjs`. Só sobe quem jogou. Na Série A só o teto muda.
- Elenco inventado (quase sempre Série C para baixo): 5% dos jovens de até 22 anos têm teto bem maior (`evolucao.json`, `joiasEscondidas`), com sorteio próprio, que não muda o resto do mundo.
- **Revelações** (`aplicacao/joias.ts`, `evolucao.json`): no fim da temporada, os 12% melhores jovens de cada divisão, pela nota média, ganham teto. Na janela seguinte, clubes de divisão maior do mesmo país compram os que cabem no time e no bolso. Medição (`lab/subida.ts`, duas temporadas): 70 jovens da Série D e de 8 a 13 da C subiram de divisão. Idade máxima 25, com peso maior até os 20.
- Teto revisto no pacote chega às carreiras salvas da primeira temporada (revisão 5).
- Olheiro: a missão "Joias de potencial alto" procura em qualquer posição. O nível define o alcance (país, continente ou mundo), a chance de notar cada joia e o erro no teto (`olheiros.json`).

**Partida**
- Chute de gol com efeito de lado em relação ao chute: até 1,7 m, e 2,5 m no colocado de longe (um em quatro). Sem meia-volta perto da linha de fundo. Medição: `lab/curvas.ts`.
- Velocidade de 1x a 5x num trilho de arrastar. Relógio e jogadores aceleram juntos.
- **Goleadas**: medidas em `lab/pequenos.ts`. Contra time muito menor, 68% terminam com 3 ou mais gols de diferença. O dono do projeto pediu para manter como está: o motor não mudou.

**Conversas e clube**
- Proposta recebida é negociada em conversa também na caixa. Sete jeitos de dirigente e seis de empresário (`dados/vozes.json`): só o texto muda, a dificuldade é a mesma.
- Empréstimo recusado volta como empréstimo melhor. Antes voltava como compra de R$ 0.
- 22 acontecimentos novos (36 no total). Tratamento intensivo corta 40% do tempo que falta (era 25%).

## 25/12/2026 — Prêmios, líderes, base e contratos

- **Números por campeonato** (`aplicacao/premios.ts`, `porComp` no jogador): grupos e mata-mata da mesma competição somam juntos. Carreira antiga ganha a conta a partir dos jogos guardados; jogos e notas entram na proporção.
- **Líderes** em toda liga e copa: gols, assistências, participações, nota média (mínimo de 45% dos jogos) e jogos sem sofrer gol.
- **Prêmios do ano** (`dados/premios.json`): seis do mundo, com pódio, e cinco por liga. Pesam nota, gols, nível, títulos do clube e força da liga; o sorteio é pequeno e à parte. Nome e foto dos troféus vêm do pacote; a versão livre usa nomes e desenhos próprios. Prêmio de jogador seu vira cena de gala, no máximo cinco seguidas.
- **Mercado**: escolhida a posição, a lista de ordenar ganha as funções dela (`dados/funcoes.json`) e o cartão mostra a nota. Nada novo aparece antes disso. Vale a avaliação do olheiro, com o erro dela.
- **Contratos no fim** (`aplicacao/contratos.ts`): contam como pendência até haver decisão. Avisar que não renova pede confirmação, derruba a moral e dá para desfazer pagando mais.
- **Base** (`aplicacao/base-vida.ts`): o conhecimento sobre cada garoto cresce com o tempo, com o acompanhamento de perto e com os jogos do sub-20. O aviso do menu conta só quem ainda não foi visto. Vagas de treino especial próprias.
- **Pré-contrato**: quem assinou não é mais vendido no caminho nem se aposenta antes de se apresentar. Medição: `lab/pre-contrato.ts`, 8 de 8 chegam.
- **Velocidade do treino**: medida em `lab/treino.ts`, sem mudança até o dono decidir.
- **Potencial fora do Brasil** (`pacote-real/tetos.mjs`): só sobe quem está 4 pontos ou mais abaixo do que idade e valor de mercado indicam; ninguém desce.
- **Troféus em 3D** (`ferramentas/trofeus`): arte própria, feita por um sombreador, para a versão livre e para o que não tem foto real.
- **Olheiro no mundo inventado** (`olheiros.json`, `desconhecido`): 2,5 vezes mais nomes, metade do erro, relatório a cada 4 dias e joias junto, porque lá ninguém conhece os jogadores.
- **Data confederação**: mata-mata também respeita a pausa. A liga para nas datas confederação, na Copa do Mundo e no torneio do continente; nos outros torneios ela segue e o clube perde os convocados. Medição de 2027 a 2030 em `lab/torneios.ts`.
- **Créditos e direitos**: tela de créditos no menu (`dados/creditos.json`), nome do autor no instalador, no executável e nos arquivos principais. A GPL-3.0 saiu: todos os direitos reservados, com o código à vista. A pasta usada pelo instalador no registro do Windows não mudou, para a versão nova entrar por cima da antiga.
- **Gols por campeonato**: carreira nova já nasce com a conta por campeonato ligada; antes, ao reabrir, os números do começo eram somados duas vezes.
- **Nomes do mundo inventado** (`pacote-inventado/pessoas.mjs`): guardam a nacionalidade e a primeira letra; nenhum fica a menos de duas letras do nome verdadeiro, e nenhum clube a menos de três.
- **Escudos e nomes curtos**: os 1.163 escudos foram conferidos no olho. Carreiras salvas recebem o escudo e o nome corrigidos.
- **Valores e salários conferidos** (`lab/valores.ts`): o dinheiro do jogo vale cerca de 30% do real em tudo, e continua assim. Acertada a proporção: veteranos de 32 em diante estavam baratos, jovens comuns caros, e o craque ganhava só 1,8 vez o jogador médio (agora 2,7). A folha total de cada clube não mudou. Contratos de carreiras salvas também não.
- **Linhas táticas** (`tatica/manual.ts`, `linhasDaDefesa`): o desenho sai da forma com que a tática defende, não de três grupos fixos. 4-3-3 aparece como 4-1-4-1, losango como 4-1-2-1-2, linha de cinco como 5-4-1. Quem sai para dar o bote não entorta a linha, e ela some enquanto o time ainda não se armou.

### 25/12/2026: correções do teste em equipe
Os testes que impedem a volta destes erros estão em `src/aplicacao/teste-em-equipe.test.ts`.
- **Caixa cheia**: com 300 recados, o Continuar não parava mais em aviso importante. Agora compara pelo último recado, não pelo tamanho da caixa.
- **Extras da proposta**: o bônus vale pela chance de acontecer na posição do jogador, até 20% do preço. Antes, um bônus impossível comprava qualquer um por zero.
- **Parcelas**: entrada mínima de 20% e no máximo 6 meses de receita devidos em compras (`negocios.json`, `pagamento`).
- **Recém-chegado**: por 180 dias ninguém paga mais que 110% do que ele custou, ou 40% do valor se veio de graça.
- **Troca de clube**: orçamento, propostas, lista de venda e pedidos ficam no clube antigo.
- **Pré-contrato**: quem já assinou não renova, não é comprado e não tem a multa paga.
- **Janela**: acordo e proposta caem quando ela fecha.
- **Multa**: só paga quem ganha um titular ou uma joia.
- **Sem clube**: limite do elenco é o mesmo das outras contratações (50), e um livre por semana costuma arrumar time.
- **Contrato assinado com a temporada encerrada** conta a partir do ano seguinte. Lesão longa baixa o preço.
- **Telas**: o guia some com janela aberta, Esc na tática fecha primeiro o que está aberto, mudar a formação mantém os onze, obras do CT pedem confirmação, o mercado mostra quanto o jogador rende na posição procurada e avisa quando o salário não cabe na folha, com um botão para abrir espaço.
- **Desafios** impossíveis não são sorteados, e o nível não promete ponto de talento quando já está tudo no máximo.
- **Suspensão por competição**: amarelo e cartão vermelho contam e são cumpridos no mesmo campeonato (`suspensoes.ts`). Quem está com dois amarelos aparece no pré-jogo.
- **Treino de geral largado no meio** conta a parte feita no limite da temporada. **Falta de gente**: os garotos da base completam o time, com recado.
- **Ordens individuais têm preço em grupo** (`ordens.json`, `freio`): "Lançar" e "Caçar a bola" em todos rendiam 2,07 pontos por jogo entre times iguais; agora 1,47, contra 1,43 sem ordem. Um ou dois jogadores com a ordem quase não sentem.
- **Pressão baixa protege de verdade** (`parametros.ts`): cria 1,14 e cede 0,8. "Segurar o resultado" contra time bem mais forte sofre 1,28 gol, contra 1,88 da tática neutra (400 jogos). Laboratório novo: `equilibrio-tatico.ts`.
- **Rival troca jogadores** (`trocas.json`, `rival`): 4,4 trocas por time, antes 0; gols 2,59 por jogo na Série A.
- **Partida na tela**: a saída acontece uma vez só; o painel mostra o time como está no lance da tela, e não adiantado; o segundo tempo só é jogado depois do vestiário; machucado seu para o jogo e pergunta quem entra; uma fala a cada 8 minutos, e sempre uma no vestiário; quem entra aparece com a nota na posição de quem sai. "Roubadas perto do gol" conta só desarme.
- **Mata-mata de seleção e da Copa relâmpago** empatado abre a disputa de pênaltis, e vale o placar jogado.
- **Salvar antes de jogar ao vivo**, quando o salvamento é a cada partida.
- **Amarelo cheio só para a ação principal**; aba escolhida em azul com letra amarela, filtro em azul claro. **Teclado**: com janela aberta, Ctrl+Enter não passa o dia e Tab, Enter e espaço ficam dentro dela (`foco.ts`).
- **Classificação** abre só com os campeonatos do seu clube; o resto fica em "Outras".
- **Faltas, drible e mira em relação ao nível do jogo** (`parametros.ts`, `nivelDeReferencia`): a Série D tinha 7,7 faltas por time e a Série A 18,5; agora 12 e 15. Laboratório: `divisoes.ts`. `conversao` foi a 1,29 para manter perto de 2,6 gols por jogo na temporada.
- **Jogo rápido (ligas de fora)**: defensor deixou de receber nota baixa, três trocas por time, mais passes e cartões, e diferença pequena de elenco conta mais (só até 6 pontos, para não aumentar goleadas). Laboratório: `ligas-fora.ts`.
- **Folha dos clubes da máquina**: a renovação respeita o tamanho da folha; quem cai de divisão ou está no vermelho ajusta os salários à receita (`mercado.json`, `folhaIA`); renegociar dívida corta 12% da folha. Medir com `financas.ts 4 br`.
- **Mercado do mundo**: 450 compras por janela (antes 110). Em julho cada clube renova os 14 melhores antes de o pré-contrato abrir.
- **Elenco da máquina**: sempre dois goleiros e ninguém sem posição, conferido todo mês.
- **Fama dos clubes** da máquina é puxada 30% ao ano para o que o elenco justifica; antes, os grandes de toda liga caminhavam para 99. O clube do gestor não é puxado.
- **Vagas**: campeão estadual entra primeiro na copa nacional; campeão da segunda copa continental vai à copa continental principal, o da Liga Europa à copa europeia principal e o da terceira copa europeia à Liga Europa. Argentina em turno único.
- **Mundo inventado**: coreanos, chineses e árabes com nomes próprios de lá, filtro de palavrão por pedaço, estádio de cada país, lista de apelidos brasileiros (até 4 de cada) e nenhum nome a uma letra de craque real. O pacote leva só o resumo numérico dos nomes conhecidos, para o jogo não criar um garoto com nome de craque.

## 27/12/2026: pedidos depois da primeira temporada (0.9.4)

**Partida ao vivo**
- **Diário de comandos** (`partida-viva.ts`): o motor anda na frente da tela. Tudo que o gestor faz vira um comando com o passo em que valeu, e a partida é refeita a partir do lance que está na tela (cerca de 17 ms). O que já apareceu não muda. Troca e formação esperam a bola parar, no máximo 60 s de jogo (`comando.json`); tática, função e fala valem no lance seguinte.
- **Formação com a bola rolando** (`Motor.remontar`, `distribuir`): cada um vai para perto do que sabe fazer. Quem troca de posição rende 1 ponto a menos por 4 minutos.
- **O desenho pesa** (`parametros.ts`, `desenho`): quatro na frente criam 22% mais e cedem 18% mais; cinco atrás cedem 25% menos. Entre iguais, desde o começo: 4-2-4 com 1,45 e 5-4-1 com 1,31 ponto por jogo (neutro 1,33; margem 0,09).
- **Plano de jogo por fases** (`plano-de-jogo.json`): saída, lado, gente na área, perdeu a bola, roubou a bola, escanteio, e planos que entram sozinhos ganhando (70') ou perdendo (65'). Sem escolha nenhuma, a partida é idêntica à de antes. Entre iguais, cada opção ficou entre -0,12 e +0,06 ponto; "Sair longo" vale mais contra pressão alta, de propósito.
- **Nove funções novas** (`ordens.json`), todas a até 0,06 ponto do neutro.
- **Falas sem sorteio** (`falas.json`): cada fala dá uma coisa e cobra outra; o momento aumenta só o que ela dá; repetir rende 25% menos. Gritos valem 10 minutos.
- **Auxiliar**: percebe mais coisas conforme as estrelas e traz a ação pronta num botão. **Por que não ganhamos**: duas frases, a que mais pesou e a que mais pesou entre as que o técnico controla.
- **Para sozinho** na lesão e na expulsão (dá para desligar). Troca automática avisa antes de acontecer e pode ser barrada.
- **Cena**: menos passe para trás na cara do gol e menos gol feito perdido (5,4 para 1,9 por jogo).

**Dinheiro**
- **Patrocínios** (`patrocinios.json`): substituem a receita automática. Camisa cheia pelo preço justo dá 92% do que entrava antes; com o nome do estádio, 104%. Quem não escolhe fica com 68% a 100% (o diretor fecha por 6% a menos). Marcas inventadas nos dois jogos.
- **Jogador comum mais barato** (`mercado.json`, `comum`): de geral 55 a 73 o preço cai até 55%. Medido em três anos: ninguém no vermelho nas quatro divisões.
- **Oferta recusada** volta no máximo duas vezes e nunca passa do teto da primeira. A máquina paga 12% a mais por titular e 25% por peça-chave.
- **Aporte** limitado a R$ 5 bilhões por carreira: numa carreira real o caixa chegou a 10 elevado a 44.

**Elenco**
- **Gerais e potenciais**: relatório `achados/10-gerais-e-valores.md`; 333 correções "certeza", a segunda divisão da Turquia inteira (+7) e 2.081 veteranos com teto de garoto. `ferramentas/pacote-real/correcoes-gerais.mjs`, já no `fechar.sh`. Carreiras em andamento não mudam de geral.
- **Treino sem limite por temporada**, mas para 3 pontos acima do potencial de partida: sem isso todos viravam craques só treinando.
- **Garoto de até 20 anos sem jogar** cresce mais (piso de minutos 0,55 para 0,70).
- **Contratos**: renovar em grupo pelo que pedem (`lote.ts`); 300 dias entre renovações; sem multa por padrão.

**Temporada**
- **Fim de temporada** em cinco passos, com pré-temporada: volta cedo, certa ou tarde, e amistosos (`pre-temporada.json`). Encerrada a temporada, os dias passam de semana em semana.
- **Ranking de clubes** (`ranking-clubes.ts`): conta da confederação para o Mundial (3 vitória, 1 empate, 3 por fase, quatro anos). Depois dos campeões do continente, as vagas vão para os primeiros.
- **Acontecimentos**: 84, e cada resposta mostra o que gera. Oito puxam uma continuação dias depois.

**Telas**: Início com calendário e "Para decidir"; Notificações com uma cor para cada sentido; Finanças, Treino, Negociação e Contratos refeitos; página de qualquer time; botão direito; tutorial que avança quando a pessoa faz; tela cheia; carreira em arquivo.
Fontes do ranking: [confederação, detalhes do Mundial de Clubes 2025](https://inside.fifa.com/organisation/fifa-council/media-releases/fifa-council-confirms-key-details-for-fifa-club-world-cup-2025-tm) e [Goal, como funciona a classificação](https://www.goal.com/en/news/club-world-cup-2025-how-qualification-works-list-qualified-teams/bltac42bd2227f80540).
- **Papel de reserva** (`negocios.json`, `papeis`): entre o rodízio e a aposta. Pede 3% a mais de salário e não perde moral nem reclama do banco. Titular recusa; ambicioso só aceita se já for o fim da fila. Veterano fora dos 18 melhores passa a esperar esse papel.

## 28/12/2026: segunda rodada de pedidos (0.9.4)

- **Salvar aos poucos** (`Jogo.partesDoSave`, `persistencia.salvarAosPoucos`): a carreira de 85 MB virava texto de uma vez, duas vezes por partida. Agora vai em fatias de 5 ms e blocos de bytes de 4 MB (`salvar_parte`, `salvar_fim`, fora da linha principal da janela). Se a carreira muda no meio, recomeça. A cópia anterior é o mesmo arquivo com outro nome, sem regravar.
- **Passos curtos** (`Jogo.passos`, `adiantarDia`): os dias e os jogos rodam em fatias de 10 ms. Com a tela de preparação aberta, os outros jogos do dia já são calculados. Simular: de 1.633 para 131 ms parado; abrir a partida: 62 ms; quadro pior na partida: de 900 para 35 ms.
- **Emprestados** com índice: a pergunta varria 32 mil jogadores a cada tela. **Taças** sem `drop-shadow` (35 para 7 ms por quadro). **Escudos** codificados um por vez, fora da tela. O **registro** só trabalha com a tela à toa.

**Partida** (relatório `achados/13-partida-fiel.md`; medidores em `ferramentas/medidores-partida` e `lab frente-do-gol.ts`)
- **Decisão na frente do gol** (`dados/frente-do-gol.json`, `motor.decidirNaFrente`): chutar, rolar, tabelar, driblar o goleiro, cavar ou segurar, pela chance de gol de cada uma. Visão enxerga o companheiro, ambição e trabalho em equipe fazem o fominha, frieza evita a escolha errada. Média de gols mantida (2,35 em 500 jogos; antes 2,39); gols de passe rolado, tabela ou dois contra um: 0,9 por jogo.
- Entrar na área pelo meio ficou mais difícil e há mais chute de fora (7,5 por jogo; antes 3,3). Pênalti nasce também dessa decisão.
- **Cena**: rolada, tabela e dois contra um têm movimento próprio; cruzamento rasteiro vai rasteiro; chutes nascidos de bola alta caíram de 74% para 44%; avisos no campo, de 95 para 67 por jogo. Defesa volta com mais gente e o ataque ocupa as duas traves com a bola no meio.

**Copas** (`formatos-copas.json`, `supercopas.json`)
- 34 supercopas, da Supercopa do Brasil à Recopa em dois jogos. Participantes: campeões do ano anterior; sem eles, o vice da liga.
- Regulamentos conferidos na busca: copa nacional 2026 (fases iniciais e final em jogo único), Paulista (só a final em dois jogos), estadual (final única) e Gaúcho (semifinal e final em dois). Os outros países seguem o formato conhecido até 2026, sem conferência uma a uma.

**Mercado e carreira**
- **Treino**: sem limite por ano, mas com o mesmo ganho da 0.9.3 em toda idade (5 pontos até 21, 4 até 25, 3 até 29, 2 até 33, 1 depois). Para 10 pontos acima do potencial de partida; na 0.9.3 não parava nunca.
- **Preço de craque** (`premioCraque` 9 e expoente 2; contrato no último ano vale 62%, antes 45%): Bellingham de 87 no último ano, R$ 59 para 107 milhões.
- **Olheiros**: quando esgotam quem serve, abrem a busca (nível, idade, preço, posições). Na carreira de 2031, de 0 para 5 nomes por semana. Missão nova: para ser reserva.
- **Talentos**: cinco novos (olho clínico, vendedor, marqueteiro, disciplinador, carismático).
- **Patrocínio**: marcas que ainda estudam o clube podem pagar 8% a 30% mais, ou desistir. Assinar fecha a porta para elas e para as concorrentes do mesmo ramo; dias depois sai na imprensa quanto iam pagar. Dá para encerrar antes, com multa.
- **Da equipe de teste**: limite de salário não encolhe mais na virada, acerto do ano seguinte não é trocado, estádio volta ao nome antigo ao sair do clube, preço nas indicações é o que o clube aceita, sem clube valorizado pede luva maior, campo da partida estava espelhado, chance dos acontecimentos estava do lado contrário, tutorial acende e sai da frente.

**Conteúdo e emoção** (pedidos da madrugada de 28/12)
- **Memória da carreira** (`memoria.ts`): contagens, ex-jogadores que voltam contra você ("lei do ex"), álbum com até 8 momentos por temporada, e o que mudou depois de cada jogo.
- **Sonho da carreira** (`sonhos.json`, 14): um entre três, vale por muitas temporadas; realizar dá 3 pontos de fama e 900 de experiência.
- **Acontecimentos**: 126, com 32 que só aparecem quando combinam com o momento (goleada, véspera de clássico, jejum do atacante, semana sem jogo...). **Conquistas**: 62, as novas guiadas por contagem. **Desafios**: 49, e dá para trocar o médio e o difícil uma vez por mês.
- **Criação do técnico** (`tecnico.tsx`, `criar-tecnico.tsx`, `tecnico.json`): retrato próprio em SVG com as cores do clube; aparece no topo, em Você, à beira do campo e na festa do título. Só aparência, sem efeito nas contas. Carreiras antigas recebem o convite para criar.
- **Partida** (`emocao.ts`): a tensão (minuto, placar, soma da ida, mata-mata, perigo) controla coração, torcida e borda da tela; bateria, palmas, olé e assobio conforme o jogo; câmera aproxima no perigo; câmera lenta na chance clara; manchete diferente para cada gol; aviso dos cinco minutos finais. Desliga em Configurações > animações.
- **Título em três tempos**: rufo no escuro, taça com o time e o técnico, e a campanha. O tamanho da festa segue o peso da taça.
- **Sons novos** sintetizados aqui (`ferramentas/sons/sintetizar.mjs`): coração, bateria, palmas ritmadas, olé, fogos, rufo, impacto, trave, rede, fanfarra, conquista, assobio. Livres, valem nos dois jogos.
- **Movimento**: ataque chega na área no pique e a linha de defesa afunda. Contra a partida real: segundo pau 29% (real 25%), atacantes na área 1,1 (1,4), defensores entre a bola e o gol 3,8 (4,8). Falta: trocas de posse ainda altas, 17 por minuto contra 10, porque 90 minutos cabem em 10.
- **Equilíbrio tático** depois do motor novo: de 1,17 a 1,61 ponto entre iguais (antes, 1,08 a 1,62). Pênaltis: 0,24 por jogo.

**Calendário, clubes e base** (pedidos da manhã de 28/12)
- **Datas reais**: calendário da confederação de 2027 (estaduais até 7/3, copa nacional até dezembro, playoffs da Série B) e janelas da confederação até 2030 (`selecoes.json`: janela única de setembro e outubro). O erro da final sem time vinha daqui: semifinal e final dos estaduais estavam em 22 e 29/3, dentro da data confederação.
- **Diferença assumida**: a Série A começa em 11/3, depois dos estaduais (na vida real, em 27/1), para os times terem três dias entre os jogos. As ligas da Europa seguem no ano civil.
- **Ajuste automático** (`copas.ts`: `separarDatas`, `primeiroDiaBom`, `adiar`, `conferirAgenda`): três dias entre jogos, nada em data confederação, e jogo com o elenco convocado é adiado com aviso; na ida e volta, a volta anda junto. Medido em 2027: 0 jogos em data confederação; menos de 1% dos intervalos com dois dias. Laboratório: `calendario.ts`.
- As datas em `dados/` valem para 2027; nos outros anos usa-se o mesmo dia da semana mais próximo (`naTemporada`).
- **Copas novas**: Nordeste, Sul-Sudeste e Verde (`regionais.json`, `regionais.ts`), vagas pelo estadual do ano anterior, sem quem está em copa continental. Sul-Sudeste e Verde têm formato simplificado. Playoffs de acesso da Série B (3º a 6º). copa nacional com 68 clubes: a Série A entra na 3ª fase (na vida real, 126 clubes e quinta fase).
- **Sede das finais** (`sedes.mjs`): anunciadas por ano (confederação até 2029, segunda copa continental 2027) e rodízio de estádios quando ainda não há anúncio; nunca a casa de um finalista. O começo do ano traz a lista.
- **Rumo dos clubes** (`projetos.ts`, `projetos.json`): SAF ou novo dono, gestão elogiada e crise, por alguns anos; quem cai vende o time e quem sobe se reforça. Em 7 temporadas (2 mundos): 32 e 34 clubes diferentes na Série A; antes, os mesmos caíam e voltavam. Laboratório: `mobilidade.ts`.
- **Base** (`caca-talentos.ts`, `copinha.ts`, `base-novidades.tsx`): olheiros por país com bandeira, fichas para virar, filosofia da base, torneio de juniores em janeiro e "Crias da casa".
- **Bandeiras** (`public/bandeiras`, coleção flag-icons, MIT; `bandeira.tsx`): valem nos dois jogos. Não confundir com o escudo da seleção.
- **Técnico**: 12 modelos prontos, 21 cabelos, 12 barbas, 18 chapéus, 18 roupas, 18 manias, bordão. As grades têm sempre um número de opções que fecha a linha.
- **Partida**: posição na tabela ao vivo e gols dos outros campos (`tabela-viva.ts`), "Entrou e resolveu", o que cada gol vale.
- **Salvar** (`fila-de-salvar.ts`): uma gravação por vez, em fila. Antes, simular logo depois de abrir o jogo não salvava.

## Onde parou (28/12/2026)
- Versão 0.9.4: 313 testes passando, tipos sem erro. As três carreiras reais (cópias) abriram e atravessaram a virada do ano, sem jogo atrasado nem final desfalcada.
- Equipe de teste: relatórios 14 (revisão) e 15 (treinador) aplicados, menos o prêmio dos desafios (item 11 do 15), que mexe na dificuldade e precisa ser medido antes.


## 28/12/2026, tarde: partida medida contra partidas reais, rivais com jeito próprio e técnicos (0.9.5)

**Dados reais usados só para medir** (ficam fora do projeto)
- Posição de cada jogador e da bola: 25 partidas. Bundesliga, da DFL (figshare 28196177, CC BY), SkillCorner opendata e Metrica sample-data. As 9 partidas antigas da SkillCorner foram descartadas: só têm quem aparece na câmera.
- Cada toque: 290 partidas do StatsBomb open data (7.064 chutes). Números por time: 1.278 partidas de 13 ligas, da ESPN.
- Ferramentas em `ferramentas/medidores-partida`: `converter-reais.mjs`, `regua.mts` (68 medidas com a faixa entre as partidas reais; as faixas estão em `faixas-reais.json`, e `regua.mts faixas 6` mede sem os arquivos), `toque-a-toque.mts`, `jogadas.mts`, `porque.mts`, `quemcorre.mts`, `espn.mjs`. Laboratório `reta-final.ts`.

**Movimento** (`cena.ts`): 25 medidas fora da faixa real no começo, de 6 a 14 agora (em 68), conforme os jogos sorteados.
- O lugar de cada botão corria a 6 m/s junto com a bola. Agora o bloco acompanha com atraso (1,7 s), quem defende reage antes, e só vai para o trote quem ficou longe do lugar.
- 66% dos passes com a bola rolando saíam pelo alto; agora só quando não há linha rasteira e a distância pede. Passe a 11 m/s em média (era 15).
- Bola espirrada em corte é de quem chegar antes. Quem recebe tem menos espaço. Toque de primeira mais comum.
- Ultrapassagem, tabela e triângulo contados do mesmo jeito no real e no nosso. Quem ultrapassa recebe em 23% das vezes no real.
- A corrida depende do estilo de quem corre (`jogadas.json`, `quemVai`).
- Ainda fora, por pouco: corre um pouco mais que o real, retoma menos a bola em 5 s, largura do bloco. Causa principal: 90 minutos em 10, com a mesma quantidade de chances.

**Motor**
- **Tamanho das chances** (`frente-do-gol.json`, `chance`): chutes de dentro da área de 28% para 52% (real 60%), chance clara de 1% para 3% (real 7%), distância mediana 15,8 m (real 15,9), mais gol de bola parada e no fim.
- **Reta final** (`parametros.ts`, `retaFinal`): depois dos 78, quem precisa do gol vai com tudo; mais ainda em mata-mata e jogo que vale. No real, depois dos 85, quem perde por um chuta 49% mais.
- **Todos na área** (`comando.json`): nos minutos finais, perdendo, o goleiro sobe na bola parada. O rival também faz.
- **Fôlego**: a resistência pesa três vezes mais; em três dias o titular volta a uns 90%. **Lesões** (`lesoes.json`): 6 por clube no ano (eram 9), de 3 dias a 2 semanas o comum, 5 meses o máximo. A dificuldade muda a chance, não a duração.
- Quatro formações novas: 3-4-2-1, 3-4-3, 5-4-1 e 4-3-1-2.


**Rivais** (`tecnico-ia.json`, `jeito-coletar.mjs`, `jeito-aplicar.mjs`): formação, posse, bola longa, cruzamentos e pressão dos últimos 10 jogos reais viram o jeito de cada um de 319 clubes. Ajuste novo da carreira: sempre igual, variam, bem variados (estudam a sua tática). O clube muda de ideia de jogo ao longo dos anos.



**Erro raro corrigido**: a "bola longa para apertar" apagava um pênalti que estava sendo montado.

## 28/12/2026 (tarde): versão 0.9.6

**Partida**
- Ritmo e distâncias da cena viraram dados (`dados/movimento.json`), procurados por computador contra 25 partidas reais (`ferramentas/medidores-partida/buscar.mts`) e provados em jogos fora da busca.
- `onde-ficam.mts` mostrou a causa comum: o nosso time atacava 8 a 10 m mais recuado que o real.
- Relógio (`condutor.ts`, `freio`): o placar espera o lance e recupera o atraso com a bola rolando. Nunca para nem dispara.
- Tiro de meta, escanteio e pênalti: a bola rola até a marca (`levarBola`, `passosDoTiroDeMeta`). Antes pulava umas 5 vezes por jogo.
- Falta comum nunca dentro da área; impedimento aparece na tela; quem passa da linha volta logo. Conferência: `paradas.mts` e `impedidos.mts`.
- Simulação rápida (`dados/rapido.json`): entre times muito fortes cada ponto de geral vale mais. Campeão inglês de 78 para 87 pontos.

**Telas**
- Medidas fora da faixa real: 11 a 14 de 68 antes; 2 e 3 em 48 jogos que a busca não usou.
- Causa de vários defeitos: duas telas com a mesma classe de CSS. Conferir sempre com `ferramentas/prints/classes-repetidas.mjs`, `marcas-que-colidem.mjs` e `varredura.mjs` (abre todas as telas em três tamanhos; o navegador de teste agora mostra as barras de rolagem).
- Ficha do jogador do tamanho do resumo ao lado do campo; treino com cartões e um botão só; botão Treino no resumo e na ficha.
- Intervalo: janelinha com Gerenciar ou Continuar. Gerenciamento com abas e a mesma gaveta de reservas da tela de tática (`gaveta.tsx`); arrastar para um lugar vazio muda a posição.
- Jogo da seleção abre a escalação dela; depois volta para a tela anterior.
- A aba é o título: o nome da tela não se repete embaixo. Telas vazias dizem o motivo e o próximo passo (`Vazio`). A última linha de cartões sempre se completa.
- Campos desenhados: `sem-bater.ts` separa as peças para nome e foto nunca se cobrirem (prova em todas as formações).

## 28/12/2026 (noite): versão 0.9.7

- **Impedimento pela regra 11** (`cena.ts`: `irregular`, `emLinha`, `impedir`): posição conferida no instante do toque contra o penúltimo defensor, a bola e o meio-campo. Quem está impedido não recebe: volta para a linha. Só se apita quem estava mesmo à frente. Antes, 15 de 16 apitos eram falsos. Lateral, escanteio e tiro de meta não têm impedimento.
- Na tela: linha tracejada no penúltimo defensor e bandeira em quem está à frente (ligada por padrão, botão "Impedimento", tecla I). No apito, as duas linhas e a distância.
- **Relógio** (`condutor.ts`, `mira`, `teto`): mira a hora do lance e nunca passa do minuto dele antes de acontecer. Chute, falta, cartão e impedimento só contam quando acontecem na tela. Antes o minuto diferia em metade dos lances; agora em nenhum.
- Provas: `impedimento.test.ts`, `condutor.test.ts` e `impedimento-certo.mts`.

## 28/12/2026 (noite): versão 0.9.8, carreira longa

- **Limite do treino** (`aprendizado.json`, `limiteDoTreino`): potencial de partida mais 3 pontos até 21 anos, 2 até 25, 1 até 29 e nada depois; ninguém passa de 94 só treinando, a não ser quem nasceu para mais. Acima de 84 cada ponto alonga o prazo. No limite, só mantém e a vaga é liberada. Quem já passou do limite numa carreira antiga não perde o que tem.
- **O preço do sucesso** (`sucesso.json`, `sucesso.ts`): `dominio` mede diferença para os três melhores rivais e títulos recentes. Na virada do ano até quatro rivais recebem dinheiro e contratam, também fora do país; na janela, um craque pode receber convite (cobrir, liberar ou pedir que fique); quem enfrenta o time joga com até 2,2 pontos a mais. Desligado no Casual, metade no Dinâmico.

## 28/12/2026 (noite): versão 0.9.9, em preparo

- Limite do treino maior, a pedido: 6 pontos acima do potencial até 21 anos, 5 até 25, 3 até 29 e 1 depois. Carreira antiga: a comissão pergunta uma vez se o gestor quer ajustar aos poucos quem passou (2 pontos por ano) ou deixar.
- Prêmios do mundo (`premios.json`, `vitrine`): fora da Europa o voto pesa 58%; ganhar o continente devolve 14 pontos e participar de muitos gols até 28. Colegas de clube dividem votos.
- Terceira rodada de agentes em `documentacao/achados/3-rodada/`: caça-bugs, diversão e simulação da partida.

### 0.9.9, terceira rodada de testes (28/12/2026)
Três agentes testaram (bugs, diversão, partida); relatórios em `achados/3-rodada/`.

- **O jogo reconhece o que foi construído** (`feitos.ts`, `dados/feitos.json`): marcas redondas de jogos e gols no clube, quem mais marcou e jogou com o gestor, degraus de geral (70, 75, 80...), fim de sequência, revanche, primeira convocação. Só texto, número e foto: nada de animação. Uma marca por jogo, para não virar enxurrada.
- **Carreira antiga**: títulos passados entram no álbum e as contagens alcançam a história, uma vez só, sem avisos em série.
- **Chegar ao limite virou escolha** ("Chegou ao topo: e agora?"): característica nova, cuidar de um garoto da base ou só jogar.
- **O desafiante do ano**: o melhor rival recebe mais reforço que os outros três (`sucesso.json`, `desafiante`).
- **Boatos** de outros clubes ficam no jornal. Na caixa, só de quem é seu ou observado.
- **Cobrir convite** respeita o limite da folha, como qualquer renovação.
- **Antes do jogo**: os dois campos ocupam a altura da janela; o relatório do auxiliar é o mesmo nas Notificações, em Conselhos (`relatorio.tsx`).
- **Partida**: a defesa não passa da linha da bola (antes se amontoava na lateral); "Cair por dentro" e "Lateral por dentro" passam a valer na tela (comparavam com −1, os dados usam −1,4 e −1,6); rival a 9,15 m na falta e no impedimento; arremesso lateral existe (0,6 → cerca de 5 por jogo); quem ataca trota até o lugar.
- **Renovação tem piso** (`contrato.json`, `piso`): quem ganha muito abaixo do mercado pede pelo menos 25% do que outro clube pagaria. Vale para todos, porque carreira antiga não guarda quem veio da base.
- **"Toque de bola"**: um ou dois toques com a bola rolando (de 3 para cerca de 5 passes por posse; no real, 6,7 contra 3,2). No lance marcado todos dominam antes, senão o jogo passava de 15 minutos.
- **Craque e técnico do mês** (`idolos.ts`): na liga do gestor, pelo que se fez no mês. O técnico é medido contra o que o elenco prometia; o craque não se repete dois meses seguidos. Só vira recado quando é seu.
- **Despedida**: em novembro, quem tem 33 anos e 100 jogos com o gestor diz se vai parar. Jogo de despedida, vaga na comissão ou camisa para um garoto.
- **Sobra na área**: bola na ponta, um do meio guarda a marca do pênalti (igualdade no meio da área caiu de 50% para 26% do tempo, `area.mts`).
- **Travadas** (`ferramentas/prints/travadas.mjs`): o retrato do técnico era redesenhado duas vezes por segundo na partida; cada escudo pronto redesenhava todos os outros; o Mercado calculava uma lista fechada. Na partida ao vivo, de 15 engasgos em 6 s para nenhum.
- **Marcas**: 24 patrocinadores e 6 de material esportivo novos, todos com logo próprio (`patrocinios.json`, `logo`), e as placas em volta do campo mostram as marcas do mandante. Nomes e desenhos inventados.
- **Prorrogação** (`prorrogacao.json`, conferida nos regulamentos): dois tempos de 15, uma troca a mais, pausa antes de começar. copa continental principal, segunda copa continental, Copa América e Copa Ouro só na final; Copa da Itália e copa da liga inglesa na semifinal e na final; copa nacional e estaduais, nunca. Vale na partida ao vivo, na simulada e na das seleções.
- **Saída de bola**: o time inteiro sobe no trote, quem tem a bola espera o bloco (`esperaTime`) e a zaga fica entre as traves com a bola na ponta. Entre 15 e 30 m do próprio gol, de 5,6 para cerca de 6,6 companheiros à frente da bola (real: 6,8 a 8,6). As medidas entraram na régua (73).
- **Táticas e funções conferidas** (`taticas.mts`, as mesmas partidas para cada opção): gente na área de 0,8 (muralha) a 2,6 (tudo ao ataque); última linha de 18 a 50 m. "Subir", "Ficar atrás" e "Vir buscar" ficaram mais visíveis. "Ficar na área" quase não muda a posição: o centroavante já fica lá.
- **Marcas paródia**: 48 patrocinadoras e 12 de material, com nomes e desenhos próprios que só lembram as reais, em formatos variados (redondo, retangular, triangular).
- **Cada número da ficha muda o jogo** (`cada-numero.ts`: o mesmo time contra ele mesmo, com 20 pontos a mais em um atributo; `no-lance.ts`: o que muda no lance dele, também para os 32 estilos). Não faziam diferença: primeiro toque, equilíbrio, coordenação, chute de longe, determinação, agressividade (só fazia falta), saída e bola aérea do goleiro, reposição longa, "cresce em jogo grande", versatilidade e adaptabilidade. Agora entram em `P.gesto`, sempre em torno da média do jogo.
- **Encaixe** (`encaixe.ts`, mesmo GER): a posse pede passe e domínio, o contra-ataque pede velocidade, a bola longa pede força e cabeceio, o cruzamento pede quem cruza. Um elenco de toque ganha 0,30 gol esperado por jogo na posse e perde 0,20 no jogo direto.
- **Dificuldade igual** (`favorito.ts`): favorito contra os últimos vence 62,0% (era 63,1%) na A e 67,9% (era 67,8%) na B. Para isso, o peso geral da diferença caiu e a zebra começa antes.
- **Estilos corrigidos**: "Marca na frente" roubava menos bolas que sem ele; "Chega na área" não chutava mais; "Ataca o espaço" recebia menos.
- **Movimento**: o meio-campo volta para trás da bola, um homem fecha entre ela e o gol, e o passe não volta sempre para quem tocou. Fora da faixa real: de 10 para 6 das 73 medidas. Quando a partida atrasa por excesso de chances, o relógio recupera nos trechos sem lance (`recupera` em `condutor.ts`).
- **0.9.10: só "Fim da carreira" encerra** uma carreira por falência. "Diretoria salva" intervém sempre, com custo de confiança (antes acabava na segunda vez da temporada). "Renegocia" junta tudo num acordo só, limitado a 24 meses de receita. Dá para trocar nas Configurações, no meio da carreira.
- **0.9.10: ninguém chuta para fora de propósito.** A saída longa vai para um atacante; passe comprido demais só sob pressão ou acima de 24 m. De 4,3 para 0,3 por jogo.
- **Fica para depois**: pacto da temporada.

## 01/01/2027: pré-versão 1.0 (1.0.0-beta.1)

- **Piso do geral em 50** (`escala.json`, `escala.ts`): o pior profissional tem 50; de 66 para cima nada mudou. Preço e salário continuam na conta antiga (`cru`). Carreira antiga é convertida uma vez (`estado.escala`).
- **Promessa dispara jogando** (`evolucao.json`, `arranque`): até 70 cresce por partida, depois segue 25% mais rápido. Nos outros clubes o arranque vale 0,1: o mundo mantém o ritmo antigo de jogadores acima de 70 (98 para 195 em seis anos antes, 100 para 204 agora). Abaixo de 66 o crescimento mensal é contado na escala antiga (`somarNaEscala`), senão o piso encurtava o caminho até 70.
- **Preço de jovem** acompanha o que ele já mostra (`certeza`): garoto de 50 com teto alto custa centenas de milhares, e o valor dispara depois de 65.
- **Dinheiro**: "A diretoria cobre" é o padrão fora do modo realista. O clube nunca fica devendo; dívida só para quem escolhe. Cada opção do começo explica o que acontece.
- **Pré-temporada jogável**: três torneios por ano com cota e prêmio, e amistosos por cachê.
- **Três dias de descanso** (`copas.ts`, `darDescanso`): a copa anda alguns dias ou o jogo de liga vira jogo atrasado, mesmo depois da última rodada, longe do meio de semana das copas. Casos com menos de três dias: 52 a 64 por ano antes, 3 a 7 agora. O gestor é avisado.
- **Jeito de jogar das seleções** (`pacote.selecoes[x].jeito`): medido nos jogos reais (Copa de 2026, eliminatórias, continentais) e comparado com as 28 de nível mais próximo; comparando com todas, toda gigante virava "posse". Sem medida, o sorteio tem 11 jeitos. Rivais passam a usar também a organização do time (saída, virada da bola, lado, chegada). Equilíbrio conferido em `jeitos.ts`.
- **Quem faz os gols** (`vigia`, `naBolaParada`, `rolar.vigia`): a defesa vigia o melhor finalizador, mais ainda depois que ele marca, e zagueiro sobe na bola parada. Centroavante fazia 53% dos gols (real, um terço), agora 35%; zagueiro foi de 1% a 9%. Artilheiro da primeira divisão: de 41 gols para 20 a 25. A média de gols ficou a mesma.
- **Lances sem sentido** (`absurdos.mts`): passe para onde ninguém chega, bola solta sem dono e toque no pé do rival caíram de 6,5 para cerca de 2 por jogo.
- **Relógio da partida** freia antes do fim do minuto quando outro lance vem nele: parado em 0,7% do jogo (era 4,2%).
- **Virada de temporada**: de 48 para 12 segundos (o índice de jogadores era refeito a cada compra).
- **Recados**: negócios de clubes distantes, saídas por fim de contrato e garotos novos viram um recado só cada. Nome de país em recado de seleção mostra a seleção, não o clube de mesmo nome.
- **Rosto desenhado**: cada um com o próprio recorte; dividido, sumia quando o primeiro da página estava escondido.
- `cacador.ts`: fiscal que joga a carreira e confere textos, datas, dinheiro, elencos, imagens e tabelas. Rodar antes de cada versão.

## 01/01/2027 (noite): 1.0.0-beta.2

- **Gerais espalhados** (`escala.json`, `gerais.ts`): o piso 50 espremia tudo entre 54 e 66 em quatro números; um terço do mundo tinha 63, 64 ou 65. Agora o piso é 45 e de 55 para cima a escala é a própria força. O geral mais comum caiu de 12,5% para 5,3% dos jogadores. Carreira da beta.1 é convertida uma vez (`estado.escala` 2); quem tem 66 ou mais não muda.
- **Elencos pequenos com variedade** (`variedade.ts`): na Série D o desvio dentro do time era de 1,6 ponto. Os jogadores se afastam da média do time, que fica igual, assim como a folha. O maior grupo com o mesmo geral num elenco caiu de 7,7 para 5,0. O elenco do gestor não é mexido na conversão.
- **Dificuldade igual**: favorito contra os últimos na A 63,6% (era 62,8), B 68,3% (66,0), C 48,7% (47,3) e D 49,3% (46,0), com 1.500 jogos. Depois disso o contraste da D ainda foi reduzido um pouco (`contraste`).
- **Reserva para a posição** (olheiro, `banco`): antes trazia quem não aceitava o banco e gente do nível do titular. Agora só dificuldade até "Média" na função de reserva, de 1 a 10 pontos abaixo do titular, com preferência por menos de 30 anos.
- **Fôlego** (`evolucao.json`, `fadigaResistencia`): quem tinha resistência 45 começava a quarta partida seguida, a cada três dias, com 46% e o time inteiro parava. Agora começa com 78%; 30, com 65%; 70, com 91%. Dentro da partida quase não mudou (mediana aos 70 minutos de 71 para 74, trocas de 4,3 para 4,2).
- **Avisos de oferta**: posição, geral e idade embaixo do título; posição, geral, valores e prazos em negrito.
