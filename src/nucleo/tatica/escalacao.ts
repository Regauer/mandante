import { overallAtributos, familiaridade, fatorFamiliaridade } from '../entidades/overall';
import type { Jogador, Posicao, Tatica } from '../entidades/tipos';
import { vagasDaTatica } from './formacoes';

export function disponivel(j: Jogador): boolean {
  return j.lesaoDias <= 0 && j.suspensoJogos <= 0;
}

/** Valor de um jogador para uma vaga: atributos na posição × familiaridade × condição. */
export function valorNaVaga(j: Jogador, pos: Posicao): number {
  const base = overallAtributos(j.atr, pos) * fatorFamiliaridade(familiaridade(j, pos));
  const cond = 0.75 + 0.25 * (j.condicao / 100);
  return base * cond;
}

// Ordem de preenchimento: posições mais específicas primeiro.
const PRIORIDADE: Posicao[] = ['GOL', 'ZAG', 'LD', 'LE', 'ATA', 'VOL', 'PD', 'PE', 'MEI', 'MC'];

export interface Titular {
  jogador: Jogador;
  /** Índice da vaga na formação. */
  vaga: number;
}

export interface Escalacao {
  titulares: Titular[];
  banco: Jogador[];
}

/**
 * Escalação automática gulosa: preenche as vagas em ordem de especificidade com o melhor disponível.
 * Respeita a escalação manual quando os jogadores escolhidos estão disponíveis.
 */
export function escalar(elenco: Jogador[], tatica: Tatica, tamanhoBanco = 9): Escalacao {
  const vagas = vagasDaTatica(tatica);
  const livres = new Set(elenco.filter(disponivel));
  const titulares: (Jogador | null)[] = vagas.map(() => null);

  if (tatica.escalacao) {
    tatica.escalacao.forEach((id, i) => {
      if (!id || i >= vagas.length) return;
      const j = [...livres].find((x) => x.id === id);
      if (j) { titulares[i] = j; livres.delete(j); }
    });
  }

  const ordem = vagas.map((v, i) => ({ v, i })).sort((a, b) => PRIORIDADE.indexOf(a.v.pos) - PRIORIDADE.indexOf(b.v.pos));
  for (const { v, i } of ordem) {
    if (titulares[i]) continue;
    let melhor: Jogador | null = null;
    let melhorValor = -1;
    for (const j of livres) {
      const val = valorNaVaga(j, v.pos);
      if (val > melhorValor) { melhorValor = val; melhor = j; }
    }
    if (melhor) { titulares[i] = melhor; livres.delete(melhor); }
  }

  // Banco: um goleiro reserva (se houver) e os melhores restantes.
  const restantes = [...livres].sort((a, b) => valorNaVaga(b, b.posicao) - valorNaVaga(a, a.posicao));
  const banco: Jogador[] = [];
  const golReserva = restantes.find((j) => j.posicao === 'GOL');
  if (golReserva) banco.push(golReserva);
  for (const j of restantes) {
    if (banco.length >= tamanhoBanco) break;
    if (!banco.includes(j)) banco.push(j);
  }
  const lista: Titular[] = [];
  titulares.forEach((j, vaga) => { if (j) lista.push({ jogador: j, vaga }); });
  return { titulares: lista, banco };
}
