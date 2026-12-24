import type { Clube, Objetivo } from '../entidades/tipos';

/** Pontos esperados numa partida, pela diferença de reputação e mando. */
export function pontosEsperados(rep: number, repAdv: number, emCasa: boolean): number {
  const diff = (rep - repAdv) / 25 + (emCasa ? 0.35 : -0.35);
  const pVitoria = (1 / (1 + Math.exp(-diff))) * 0.75;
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

  // uma posição abaixo ainda não incomoda
  return Math.max(-1.1, (diff + 1) * 0.15);
}

/** Até onde vai a confiança com o time abaixo do objetivo: a diretoria não fica satisfeita com quem luta para não cair. */
export function tetoConfianca(posicao: number, objetivo: Objetivo): number {
  const falta = posicao - objetivo.posicaoMaxima;
  return falta <= 2 ? 100 : Math.max(35, 84 - falta * 5);
}

export function avaliacaoFinal(
  posicao: number,
  objetivo: Objetivo,
): { delta: number; texto: string } {
  const diff = objetivo.posicaoMaxima - posicao;

  if (diff >= 3) {
    return { delta: 30, texto: 'A diretoria está muito satisfeita: objetivo superado com folga.' };
  }
  if (diff >= 0) return { delta: 20, texto: 'A diretoria está satisfeita: objetivo cumprido.' };

  if (diff >= -2) {
    return {
      delta: -7,
      texto: 'A diretoria esperava mais, mas reconhece que o objetivo ficou perto.',
    };
  }
  return { delta: -20, texto: 'A diretoria está muito insatisfeita: o objetivo ficou longe.' };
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
