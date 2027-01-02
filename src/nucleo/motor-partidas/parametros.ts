/**
 * Parâmetros de calibração do motor. Ajustados pelo laboratório (npm run lab:partidas)
 * para bater as faixas de referência do futebol sul-americano.
 */
export const PARAMETROS_MOTOR = {
  vantagemCasa: 3.4,
  variacaoForma: 6,
  fadigaPorMinuto: 0.55,
  /** Quanto a resistência segura o fôlego em campo: [base, divisor]. Com [1.6, 72], quem tinha 45 perdia metade num jogo só e o time inteiro morria jogando a cada três dias. */
  fadigaResistencia: [1.12, 130],
  /** Quanto cada ponto de determinação (corpo) ou concentração (cabeça) acima de 60 alivia a queda do cansaço. */
  fibra: 0.012,
  /** Quanto cada ponto de comunicação do goleiro acima de 60 ajuda a zaga a ler o passe perto da área. */
  vozDoGoleiro: 0.32,
  /** Atributos de gesto próprio, medidos em relação à média do jogo (quem está na média não ganha nem perde). Efeito de cada um em laboratorio/cada-numero.ts.
   *  dominio: primeiro toque de quem recebe, mais ainda sob pressão. raca: agressividade no bote. corpo: quanto o equilíbrio segura o chute apertado. garra: determinação de quem está perdendo. decisao: quem cresce ou some em jogo grande. area: goleiro nos cruzamentos. acucar: visão e criatividade de quem dá o último passe, na qualidade da chance. lider: pontos que o melhor capitão dá ao time. */
  /** Com cada ponto pesando mais, quem chuta bem marcaria demais: a conversão cai esta parte para cada ponto de peso a mais. */
  pontariaNoContraste: 0.07,
  /** Encaixe do elenco com o jeito de jogar, também em torno da média. alto: força, cabeceio e impulsão de quem disputa a bola longa. embalo: velocidade de quem sai em contra-ataque. costas: velocidade de quem corre atrás do lançamento. cruza: peso da qualidade no cruzamento. */
  encaixe: { alto: 0.38, embalo: 0.7, costas: 0.03, cruza: 0.42 },
  gesto: { dominio: 0.09, raca: 0.35, corpo: 0.009, garra: 0.08, garraMaxima: 3, decisao: 0.08, area: 0.003, acucar: 0.004, lider: 1.7 },
  fatorDiferenca: 0.19,
  /** No mano a mano a qualidade pesa mais que no passe: é onde o craque aparece. */
  fatorDuelo: 0.54,
  /** Quanto cada ação comum vale na nota (são muitas por jogo). */
  notaAcao: { passeFrente: 0.0135, passe: 0.006, passeErrado: -0.024, corte: 0.026, desarme: 0.05, desarmeConducao: 0.035 },
  /** Zebra: acima de `diferencaComum` pontos de atributo, uma fatia da vantagem (entre piso e teto) deixa de valer. Os outros números são o peso de cada motivo. */
  zebra: { diferencaComum: 5, base: 0.65, piso: 0.36, teto: 0.82, fechado: 0.08, contraAtaque: 0.08, aberto: 0.15, ritmoLento: 0.04, mando: 0.05, moral: 0.1, folego: 0.1, dia: 0.14 },
  /** Homem a menos: espaço para tocar e driblar, pressão que some e qualidade das chances, por jogador de diferença. Alvo: 3.039 jogos do liga nacional 2015–2022 (gols do punido ×0,70, do rival ×1,44; Maia et al., arXiv 2312.04338). */
  homemAMenos: { passe: 0.02, duelo: 0.05, pressao: 0.12, criaMenos: 0.96, criaMais: 1.08 },
  /** O placar muda o jogo: quem perde por 1 marca ×1,10 e por 2 ×1,21; quem ganha, ×0,91 e ×0,82 (mesmo estudo). Quem perde constrói e cruza mais; quem ganha joga mais direto e, com folga, pressiona menos (Fernández-Navarro et al.). Índice: 0 empate, 1 por um gol, 2 por dois ou mais. */
  placar: {
    cria: { perde: [1, 1.12, 1.2], ganha: [1, 0.9, 0.8] },
    pressao: { perde: [1, 1.04, 1.06], ganha: [1, 0.86, 0.76] },
    acoes: { perde: { longo: 0.85, cruzar: 1.12, curto: 1.05 }, ganha: { longo: 1.5, cruzar: 0.92, conduzir: 1.08 } } as Record<'perde' | 'ganha', Partial<Record<string, number>>>,
  },
  /** Reta final: quem precisa do gol vai com tudo. Em 290 partidas reais, depois dos 85 minutos quem perde por um chuta 49% mais e cria chances 45% melhores; quem ganha chuta menos, mas pega o rival aberto. `vale`: quanto o peso do jogo (0 a 1) mexe nisso. */
  retaFinal: { desde: 78, cheio: 88, cria: 0.24, acoes: { finalizar: 0.4, cruzar: 0.35, longo: 0.45 } as Partial<Record<string, number>>, contra: 0.12, pressa: 0.24, catimba: 0.2, paraFrente: 0.4, empurra: 0.026, vale: [0.65, 1.35], empateEmMataMata: 0.45 },
  /** Acréscimos em minutos: base, sorte e o que aconteceu no tempo. Jogo decidido acaba antes. */
  acrescimos: { primeiro: [1.2, 1.7], segundo: [3.3, 2.1], gol: 0.2, vermelho: 0.7, lesao: 0.6, decidido: 1.2 },
  /** Tática: qualidade das próprias chances (cria), das que cede e desgaste. Pesos pequenos de propósito: o elenco decide mais. Os medidores são o resumo mostrado na tela, conferido em lab/goleadas. */
  tatica: {
    mentalidade: { ofensiva: { cria: 1.12, cede: 1.15 }, defensiva: { cria: 0.92, cede: 0.87 } },
    pressao: { alta: { cria: 0.96, cede: 1.05, cansa: 1.45 }, baixa: { cria: 1.2, cede: 0.77, cansa: 0.74 } },
    linha: { alta: { cria: 1.08, cede: 0.9 }, baixa: { cria: 0.95, cede: 0.96 } },
    ritmo: { rapido: { cria: 0.97, cede: 1.12, cansa: 1.1 }, lento: { cria: 1.02, cede: 0.96, cansa: 0.93 } },
    /** Modo de jogo: muda o que o time tenta com a bola (pesos das ações) e, de leve, a qualidade do que cria e cede. */
    estilo: { posse: { cria: 1.9, cede: 0.75 }, pontas: { cria: 1.13, cede: 0.97 }, direto: { cria: 0.6, cede: 1.26 }, contra: { cria: 0.94, cede: 1.05 } },
    acoes: { posse: { curto: 1.5, longo: 0.45, cruzar: 0.75, driblar: 0.85, conduzir: 0.9 }, pontas: { cruzar: 1.45, driblar: 1.15 }, direto: { curto: 0.78, longo: 2.3 }, contra: { curto: 1.05, longo: 0.95 } },
    /** Encaixe entre o modo de jogo de quem ataca e o jeito de quem defende: a mesma tática ajuda contra um time e atrapalha contra outro. */
    confronto: {
      contra: { linhaAlta: 1.1, linhaBaixa: 0.87 }, direto: { pressaoAlta: 1.1, linhaBaixa: 0.93 }, pontas: { linhaBaixa: 1.08, pressaoAlta: 0.95 }, posse: { pressaoBaixa: 1.08, pressaoAlta: 0.92 },
    } as Record<string, Partial<Record<'linhaAlta' | 'linhaBaixa' | 'pressaoAlta' | 'pressaoBaixa', number>>>,
    /** Contra-ataque: quanto a mais o time acelera nos lances logo depois de roubar a bola. */
    arrancada: { longo: 1.5, conduzir: 1.35, lances: 2 },
    /** Quanto o passe curto procura ir para a frente, por modo de jogo. */
    /** Segundos de cada passe curto: quem joga com paciência segura mais. */
    calma: { posse: 1.14, direto: 0.92 } as Record<string, number>,
    rumo: { posse: 0.84, direto: 1.35, contra: 1.1 } as Record<string, number>,
    /** Bola nas costas e impedimento conforme a altura da linha de quem defende. */
    costas: { alta: 0.5, media: 0.28, baixa: 0.12 }, impedimento: { alta: 0.27, media: 0.17, baixa: 0.08 },
    /** Pelas pontas: chance de o passe curto procurar o lado do campo. */
    abrir: 0.4,
    /** Quanto a pressão alta piora o passe de quem sai jogando do próprio campo. */
    sufocoNaSaida: 0.028,
    medidores: {
      ataque: { mentalidade: { ofensiva: 0.35, defensiva: -0.35 }, pressao: { alta: 0.15, baixa: -0.1 }, linha: { alta: 0.2, baixa: -0.15 }, ritmo: { rapido: 0.3, lento: -0.3 }, estilo: { pontas: 0.1, direto: 0.05, contra: -0.1 } },
      risco: { mentalidade: { ofensiva: 0.35, defensiva: -0.3 }, pressao: { alta: 0.1, baixa: -0.1 }, linha: { alta: 0.25, baixa: -0.15 }, ritmo: { rapido: 0.3, lento: -0.25 }, estilo: { posse: -0.05, pontas: 0.1, contra: -0.15 } },
      cansaco: { pressao: { alta: 0.6, baixa: -0.4 }, ritmo: { rapido: 0.4, lento: -0.3 } },
    },
  },
  /** O desenho pesa: gente na frente cria e se expõe; cinco atrás seguram. Sem isto, buscar o empate com mais atacantes ou fechar a casa não mudava nada. */
  desenho: { atacantes: 4, comMuitos: { cria: 1.22, cede: 1.18 }, defensores: 5, comLinhaDe5: { cria: 0.98, cede: 0.75 } },
  /** Peso do centroavante para receber na área (os outros setores chegam mais). */
  presencaAtacante: 0.17,
  /** A defesa vigia quem decide: peso do melhor finalizador para receber na frente, e a cada gol que alguém já fez no jogo. Artilheiro de liga fica perto do real (15 a 30), não em 50. */
  vigia: { melhor: 0.72, porGol: 0.72 },
  /** Escanteio e falta cruzada: zagueiro sobe para a área (`sobe`: presença mínima dele ali), e a defesa cola no centroavante. Real: uns 8% dos gols são de zagueiro. */
  naBolaParada: { sobe: { ZAG: 0.75, VOL: 0.3 } as Record<string, number>, procura: { ATA: 0.55, ZAG: 1.25 } as Record<string, number> },
  /** Segundos de cada ação. Conferido com os lances anotados de uma partida real (lab/motor-real): cerca de 1 toque a cada 3 s. */
  tempo: { curto: 2.7, longo: 4.6, conduzir: 3.4, driblar: 3 },
  /** Rumo do passe curto: para trás, de lado, para a frente e em profundidade. A bola roda antes de avançar. */
  rumoDoPasse: [2.3, 3.4, 3.3, 1.1],
  /** Vontade de cada ação com a bola no pé. */
  vontade: { curto: 7.2, longo: 0.8, conduzir: 1.15, driblar: 0.7, cruzar: 1.6 },
  /** Quem domina melhor é mais procurado: peso do primeiro toque e das decisões de quem recebe. */
  procuraPorQualidade: 0.9,
  /** Quanto a pressão derruba o acerto do passe, em torno da pressão comum. Real: 86,7% livre e 72,6% apertado (StatsBomb, 12 jogos). */
  pressaoNoPasse: { comum: 1, curto: 0.2, longo: 0.14 },
  basePasseCurto: 1,
  basePasseLongo: 0.66,
  baseConducao: 0.82,
  baseDrible: 0.47,
  /** Parte dos cruzamentos certos que chega pelo alto (cabeçada); o resto é finalização de primeira. */
  cruzamentoAlto: { jogada: 0.52, bolaParada: 0.68 },
  baseCruzamento: 0.18,
  /** A cobrança de falta ou escanteio acha alguém com mais facilidade que o cruzamento com a bola rolando. */
  bolaParadaAcerta: 0.2,
  /** Bola parada desviada no caminho por um companheiro, que fica com a assistência. */
  desvioNaBolaParada: 0.45,
  baseNoAlvo: 0.265,
  pesoChute11: 1.5,
  pesoChute10: 0.55,
  pesoChute9: 1,
  pesoChuteLonge: 0.25,
  escalaFinalizacao: 45,
  /** Os gols esperados mostrados batem, na média, com os gols feitos: `escalaXg` ajusta o xG e `conversao` compensa bloqueios e goleiros. */
  escalaXg: 1, conversao: 1.19,
  chanceBloqueio: 0.18,
  /** Drible médio de quem está em campo numa partida comum. As vontades e a mira são medidas em relação a ele. */
  nivelDeReferencia: 62,
  chanceFaltaDrible: 0.145,
  chanceFaltaConducao: 0.09,
  chanceAmarelo: 0.154,
  /** O árbitro conversa mais no começo e pune mais no fim: multiplicador aos 0 e aos 90 minutos. */
  amareloNoInicio: 0.35, amareloNoFim: 1.5,
  chanceVermelhoDireto: 0.003,
  /** Expulsão conforme o minuto: [até, vermelho direto, segundo amarelo]. Alvo: 12% até os 30 minutos, 25% no primeiro tempo e 37% nos últimos 15 (19.985 jogos das cinco grandes ligas, RunRepeat). `tenso`: placar apertado no fim. */
  expulsaoNoTempo: [[30, 0.75, 1.4], [45, 1, 1.5], [75, 1.1, 1.2], [999, 1.2, 0.75]] as [number, number, number][], tenso: 1.1,
  chancePenaltiNaArea: 0.12,
  chanceLesaoPorDuelo: 0.00016, // reduzido em 2026-12-10: lesões no lance estavam frequentes demais
  /** Características: bônus pequeno (pontos de atributo) só no gesto da característica, e um pouco mais de vontade de tentá-lo. Medido em laboratorio/caracteristicas.ts. */
  estilos: { tentaDriblar: 1.3, drible: 10, lancaDeTras: 1.2, tocaCurto: 1.12, calmaSobPressao: 0.8, marcacao: 2, cruzamento: 4, finalizacao: 5, chegaNaArea: 1.6, oportunista: 1.35 },
  /** xG base por distância ao gol (linhas: 0 = coluna 11) e lateralidade (central, meia, aberto). */
  /** Falta direta: 1 em 70 gols na Copa América 2024 e 5 em 189 jogos da Liga Europa 2024/25. */
  xgFalta: 0.03,
  tabelaXg: [
    [0.304, 0.143, 0.06],
    [0.14, 0.08, 0.035],
    [0.065, 0.045, 0.022],
    [0.035, 0.025, 0.015],
    [0.02, 0.015, 0.01],
  ] as number[][],
};

/** Faixas de referência (ligas sul-americanas de primeira divisão, aproximadas). */
export const REFERENCIAS = {
  golsPorJogo: [2.2, 2.7],
  vitoriaMandante: [0.42, 0.52],
  empate: [0.24, 0.31],
  finalizacoesPorTime: [10, 15],
  noAlvoPorTime: [3.2, 5.2],
  escanteiosPorTime: [4, 6.5],
  faltasPorTime: [12, 17],
  amarelosPorTime: [2, 3.2],
  vermelhosPorJogo: [0.12, 0.35],
  acertoPasse: [0.75, 0.86],
};
