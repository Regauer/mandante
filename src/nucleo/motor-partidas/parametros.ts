/**
 * Parâmetros de calibração do motor. Ajustados pelo laboratório (npm run lab:partidas)
 * para bater as faixas de referência do futebol sul-americano.
 */
export const PARAMETROS_MOTOR = {
  vantagemCasa: 3.2,
  variacaoForma: 6,
  fadigaPorMinuto: 0.3,
  fatorDiferenca: 0.27,
  /** Zebra: acima de `diferencaComum` pontos de atributo, uma fatia da vantagem (entre piso e teto) deixa de valer. Os outros números são o peso de cada motivo. */
  zebra: { diferencaComum: 7, base: 0.48, piso: 0.25, teto: 0.7, fechado: 0.08, contraAtaque: 0.08, aberto: 0.15, ritmoLento: 0.04, mando: 0.05, moral: 0.1, folego: 0.1, dia: 0.14 },
  /** Tática: qualidade das próprias chances (cria), das que cede e desgaste. Pesos pequenos de propósito: o elenco decide mais. Os medidores são o resumo mostrado na tela, conferido em lab/goleadas. */
  tatica: {
    mentalidade: { ofensiva: { cria: 1.12, cede: 1.13 }, defensiva: { cria: 0.88, cede: 0.9 } },
    pressao: { alta: { cria: 1.02, cede: 1.02, cansa: 1.25 }, baixa: { cria: 1.02, cede: 0.92, cansa: 0.88 } },
    linha: { alta: { cria: 1.08, cede: 0.9 }, baixa: { cria: 0.95, cede: 0.96 } },
    ritmo: { rapido: { cria: 0.97, cede: 1.12, cansa: 1.1 }, lento: { cria: 1.02, cede: 0.96, cansa: 0.93 } },
    /** Modo de jogo: muda o que o time tenta com a bola (pesos das ações) e, de leve, a qualidade do que cria e cede. */
    estilo: { posse: { cria: 1.27, cede: 0.94 }, pontas: { cria: 1.04, cede: 1 }, direto: { cria: 0.82, cede: 1.03 }, contra: { cria: 0.92, cede: 0.96 } },
    acoes: { posse: { curto: 1.35, longo: 0.55, cruzar: 0.8 }, pontas: { cruzar: 1.45, driblar: 1.15 }, direto: { curto: 0.8, longo: 1.75 }, contra: { curto: 1.05, longo: 0.95 } },
    /** Contra-ataque: quanto a mais o time acelera nos lances logo depois de roubar a bola. */
    arrancada: { longo: 1.5, conduzir: 1.35, lances: 2 },
    /** Pelas pontas: chance de o passe curto procurar o lado do campo. */
    abrir: 0.4,
    /** Quanto a pressão alta piora o passe de quem sai jogando do próprio campo. */
    sufocoNaSaida: 0.045,
    medidores: {
      ataque: { mentalidade: { ofensiva: 0.35, defensiva: -0.35 }, pressao: { alta: 0.15, baixa: -0.1 }, linha: { alta: 0.2, baixa: -0.15 }, ritmo: { rapido: 0.3, lento: -0.3 }, estilo: { pontas: 0.1, direto: 0.05, contra: -0.1 } },
      risco: { mentalidade: { ofensiva: 0.35, defensiva: -0.3 }, pressao: { alta: 0.1, baixa: -0.1 }, linha: { alta: 0.25, baixa: -0.15 }, ritmo: { rapido: 0.3, lento: -0.25 }, estilo: { posse: -0.05, pontas: 0.1, contra: -0.15 } },
      cansaco: { pressao: { alta: 0.6, baixa: -0.4 }, ritmo: { rapido: 0.4, lento: -0.3 } },
    },
  },
  /** Peso do centroavante para receber na área (os outros setores chegam mais). */
  presencaAtacante: 0.21,
  basePasseCurto: 0.95,
  basePasseLongo: 0.66,
  baseConducao: 0.82,
  baseDrible: 0.52,
  /** Parte dos cruzamentos certos que chega pelo alto (cabeçada); o resto é finalização de primeira. */
  cruzamentoAlto: { jogada: 0.42, bolaParada: 0.68 },
  baseCruzamento: 0.28,
  baseNoAlvo: 0.265,
  pesoChute11: 1.6,
  pesoChute10: 0.65,
  pesoChute9: 0.25,
  pesoChuteLonge: 0.2,
  escalaFinalizacao: 45,
  /** Os gols esperados mostrados batem, na média, com os gols feitos: `escalaXg` ajusta o xG e `conversao` compensa bloqueios e goleiros. */
  escalaXg: 0.8, conversao: 1.35,
  chanceBloqueio: 0.16,
  chanceFaltaDrible: 0.16,
  chanceFaltaConducao: 0.09,
  chanceAmarelo: 0.15,
  /** O árbitro conversa mais no começo e pune mais no fim: multiplicador aos 0 e aos 90 minutos. */
  amareloNoInicio: 0.35, amareloNoFim: 1.5,
  chanceVermelhoDireto: 0.003,
  chancePenaltiNaArea: 0.12,
  chanceLesaoPorDuelo: 0.00016, // reduzido em 2026-12-10: lesões no lance estavam frequentes demais
  /** Características: bônus pequeno (pontos de atributo) só no gesto da característica, e um pouco mais de vontade de tentá-lo. Medido em laboratorio/caracteristicas.ts. */
  estilos: { tentaDriblar: 1.3, drible: 10, lancaDeTras: 1.2, tocaCurto: 1.12, calmaSobPressao: 0.8, marcacao: 2, cruzamento: 4, finalizacao: 3 },
  /** xG base por distância ao gol (linhas: 0 = coluna 11) e lateralidade (central, meia, aberto). */
  tabelaXg: [
    [0.33, 0.155, 0.065],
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
