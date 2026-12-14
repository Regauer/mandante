import type { Clube, Objetivo } from '../entidades/tipos';

/**
 * Objetivo da temporada a partir do ranking de reputação do clube dentro da divisão.
 * @param rankReputacao 1 = clube de maior reputação da divisão
 */
export function definirObjetivo(rankReputacao: number, totalClubes: number, nivel: number, vagasRebaixamento: number, vagasAcesso: number): Objetivo {
  const limiteRebaixamento = totalClubes - vagasRebaixamento;
  if (nivel === 1) {
    if (rankReputacao <= 3) return { posicaoMaxima: 3, texto: 'Brigar pelo título (terminar no G3)' };
    if (rankReputacao <= 7) return { posicaoMaxima: 6, texto: 'Vaga continental (terminar no G6)' };
    if (rankReputacao <= 13) return { posicaoMaxima: 12, texto: 'Campanha segura (até o 12º lugar)' };
    return { posicaoMaxima: limiteRebaixamento, texto: `Evitar o rebaixamento (até o ${limiteRebaixamento}º lugar)` };
  }
  if (rankReputacao <= 4 && vagasAcesso > 0) return { posicaoMaxima: vagasAcesso, texto: `Conquistar o acesso (terminar no G${vagasAcesso})` };
  if (rankReputacao <= 10) return { posicaoMaxima: 8, texto: 'Brigar pelo acesso (até o 8º lugar)' };
  return { posicaoMaxima: limiteRebaixamento, texto: `Permanecer na divisão (até o ${limiteRebaixamento}º lugar)` };
}

/** Pontos esperados numa partida, pela diferença de reputação e mando. */
export function pontosEsperados(rep: number, repAdv: number, emCasa: boolean): number {
  const diff = (rep - repAdv) / 25 + (emCasa ? 0.35 : -0.35);
  const pVitoria = 1 / (1 + Math.exp(-diff)) * 0.75;
  const pEmpate = 0.27;
  return pVitoria * 3 + pEmpate;
}

/** Variação de confiança após uma partida. */
export function variacaoConfiancaPartida(pontos: number, esperado: number): number {
  return (pontos - esperado) * 2.2;
}

/** Variação de confiança pela posição na tabela (aplicada a cada rodada após a 8ª). */
export function variacaoConfiancaTabela(posicao: number, objetivo: Objetivo): number {
  const diff = objetivo.posicaoMaxima - posicao;
  if (diff >= 0) return Math.min(1, 0.3 + diff * 0.1);
  return Math.max(-2, diff * 0.25);
}

export function avaliacaoFinal(posicao: number, objetivo: Objetivo): { delta: number; texto: string } {
  const diff = objetivo.posicaoMaxima - posicao;
  if (diff >= 3) return { delta: 30, texto: 'A diretoria está muito satisfeita: objetivo superado com folga.' };
  if (diff >= 0) return { delta: 20, texto: 'A diretoria está satisfeita: objetivo cumprido.' };
  if (diff >= -2) return { delta: -15, texto: 'A diretoria esperava mais, mas reconhece que o objetivo ficou perto.' };
  return { delta: -35, texto: 'A diretoria está muito insatisfeita: o objetivo ficou longe.' };
}

export function rotuloConfianca(c: number): string {
  if (c >= 80) return 'Excelente';
  if (c >= 60) return 'Boa';
  if (c >= 40) return 'Estável';
  if (c >= 25) return 'Preocupante';
  return 'Crítica';
}

export function clubeAceitaGestor(clube: Clube, reputacaoGestor: number): boolean {
  return clube.reputacao <= reputacaoGestor + 18;
}
