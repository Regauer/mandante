/**
 * Parâmetros de calibração do motor. Ajustados pelo laboratório (npm run lab:partidas)
 * para bater as faixas de referência do futebol sul-americano.
 */
export const PARAMETROS_MOTOR = {
  vantagemCasa: 3.2,
  variacaoForma: 6,
  fadigaPorMinuto: 0.3,
  fatorDiferenca: 0.3,
  basePasseCurto: 0.95,
  basePasseLongo: 0.66,
  baseConducao: 0.82,
  baseDrible: 0.52,
  baseCruzamento: 0.28,
  baseNoAlvo: 0.28,
  pesoChute11: 1.6,
  pesoChute10: 0.65,
  pesoChute9: 0.25,
  pesoChuteLonge: 0.2,
  escalaFinalizacao: 45,
  chanceBloqueio: 0.16,
  chanceFaltaDrible: 0.16,
  chanceFaltaConducao: 0.09,
  chanceAmarelo: 0.15,
  chanceVermelhoDireto: 0.003,
  chancePenaltiNaArea: 0.12,
  chanceLesaoPorDuelo: 0.00016, // reduzido em 2026-12-10: lesões no lance estavam frequentes demais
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
