import { BANCO_PADRAO } from './banco';
import { overallAtributos, familiaridade, fatorFamiliaridade } from '../entidades/overall';
import type { Jogador, Posicao, Tatica } from '../entidades/tipos';
import { LISTA_FORMACOES, vagasDaTatica } from './formacoes';

export function disponivel(j: Jogador): boolean {
  return j.lesaoDias <= 0 && j.suspensoJogos <= 0 && !j.naSelecao;
}

/** Valor de um jogador para uma vaga: atributos na posição × familiaridade × condição. */
export function valorNaVaga(j: Jogador, pos: Posicao): number {
  if (!conta) return valorSemMemoria(j, pos);
  let l = conta.get(j); if (!l) conta.set(j, (l = {}));
  return (l[pos] ??= valorSemMemoria(j, pos));
}
/** Contas já feitas enquanto um plano é montado: a mesma pergunta se repete centenas de vezes e ninguém muda no meio. */
let conta: Map<Jogador, Partial<Record<Posicao, number>>> | null = null;
export function comMemoria<T>(f: () => T): T { if (conta) return f(); conta = new Map(); try { return f(); } finally { conta = null; } }

function valorSemMemoria(j: Jogador, pos: Posicao): number {
  const base = overallAtributos(j.atr, pos) * fatorFamiliaridade(familiaridade(j, pos));
  const cond = 0.75 + 0.25 * (j.condicao / 100);
  return base * cond;
}

/** Formação que soma mais valor com o elenco disponível. A atual só perde quando a outra é claramente melhor. */
export function melhorFormacao(elenco: Jogador[], tatica: Tatica): Tatica['formacao'] { return comMemoria(() => acharFormacao(elenco, tatica)); }
function acharFormacao(elenco: Jogador[], tatica: Tatica): Tatica['formacao'] {
  const soma = (formacao: Tatica['formacao']) => { const t = { ...tatica, formacao, escalacao: null, posicoes: null }, v = vagasDaTatica(t); return escalar(elenco, t).titulares.reduce((s, x) => s + valorNaVaga(x.jogador, v[x.vaga].pos), 0); };
  let melhor = tatica.formacao, valor = soma(melhor) + 4;
  for (const f of LISTA_FORMACOES) { const s = soma(f); if (s > valor) { melhor = f; valor = s; } }
  return melhor;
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
 * Respeita a escalação manual quando os jogadores escolhidos estão disponíveis. `peso` muda a preferência (poupar, dar chance a um jovem).
 */
export function escalar(elenco: Jogador[], tatica: Tatica, tamanhoBanco = BANCO_PADRAO, peso: (j: Jogador) => number = () => 1): Escalacao {
  return comMemoria(() => montarTime(elenco, tatica, tamanhoBanco, peso));
}
function montarTime(elenco: Jogador[], tatica: Tatica, tamanhoBanco: number, peso: (j: Jogador) => number): Escalacao {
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
      const val = valorNaVaga(j, v.pos) * peso(j);
      if (val > melhorValor) { melhorValor = val; melhor = j; }
    }
    if (melhor) { titulares[i] = melhor; livres.delete(melhor); }
  }

  // Banco: um goleiro reserva (se houver) e os melhores restantes.
  const restantes = [...livres].sort((a, b) => valorNaVaga(b, b.posicao) - valorNaVaga(a, a.posicao));
  const banco: Jogador[] = (tatica.banco ?? []).map((id) => restantes.find((j) => j.id === id)).filter((j): j is Jogador => !!j).slice(0, tamanhoBanco);
  const golReserva = restantes.find((j) => j.posicao === 'GOL');
  if (golReserva && !banco.some((j) => j.posicao === 'GOL')) {
    if (banco.length < tamanhoBanco) banco.push(golReserva);
    // o banco escolhido não coube inteiro nesta competição e o goleiro ficou no corte: ele tem preferência
    else if ((tatica.banco ?? []).includes(golReserva.id)) banco[banco.length - 1] = golReserva;
  }
  for (const j of restantes) {
    if (banco.length >= tamanhoBanco) break;
    if (!banco.includes(j)) banco.push(j);
  }
  const lista: Titular[] = [];
  titulares.forEach((j, vaga) => { if (j) lista.push({ jogador: j, vaga }); });
  return { titulares: lista, banco };
}
