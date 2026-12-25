/** Banco de reservas: quantos cabem e quem dá lugar a quem. */
import regras from '../../../dados/banco.json';
import { overall } from '../entidades/overall';
import type { Jogador, Posicao } from '../entidades/tipos';

export const BANCO_PADRAO = regras.padrao;

/** Quantos reservas a competição permite. Torneio entre países usa o padrão; seleção leva o elenco todo. */
export function limiteDoBanco(pais?: string | null, selecao = false): number {
  if (selecao) return regras.selecoes;
  return (regras.porPais as Record<string, number>)[pais ?? ''] ?? regras.padrao;
}

const SETOR: Record<Posicao, number> = { GOL: 0, ZAG: 1, LD: 1, LE: 1, VOL: 2, MC: 2, MEI: 2, PD: 3, PE: 3, ATA: 3 };

/** Quem faz menos falta no banco quando `entra` chega: alguém da mesma posição, depois do mesmo setor, sempre o mais fraco. O único goleiro nunca sai para um jogador de linha. */
export function quemDaLugar(banco: Jogador[], entra: Jogador): Jogador | null {
  const goleiros = banco.filter((j) => j.posicao === 'GOL').length;
  const podem = banco.filter((j) => j.id !== entra.id && (j.posicao !== 'GOL' || goleiros > 1 || entra.posicao === 'GOL'));
  const perto = (j: Jogador) => (j.posicao === entra.posicao ? 0 : SETOR[j.posicao] === SETOR[entra.posicao] ? 1 : 2);
  return [...podem].sort((a, b) => perto(a) - perto(b) || overall(a) - overall(b))[0] ?? null;
}

/** Leva `entra` para o banco. Sem vaga, sai quem foi indicado ou quem faz menos falta. */
export function porNoBanco(banco: Jogador[], entra: Jogador, limite: number, sai?: Jogador | null): string[] {
  const ids = banco.map((j) => j.id); if (ids.includes(entra.id)) return ids;
  if (!sai && ids.length < limite) return [...ids, entra.id];
  const fora = sai ?? quemDaLugar(banco, entra); return fora ? ids.map((id) => (id === fora.id ? entra.id : id)) : ids;
}

/** Tira alguém do banco e chama o melhor de fora para o lugar. Sem ninguém disponível, ele fica. */
export function tirarDoBanco(banco: Jogador[], sai: Jogador, fora: Jogador[]): string[] {
  const l = fora.filter((j) => j.id !== sai.id), goleiros = banco.filter((j) => j.posicao === 'GOL').length;
  const servem = sai.posicao === 'GOL' && goleiros === 1 ? l.filter((j) => j.posicao === 'GOL') : l;
  const perto = (j: Jogador) => (j.posicao === sai.posicao ? 0 : SETOR[j.posicao] === SETOR[sai.posicao] ? 1 : 2);
  const novo = [...servem].sort((a, b) => perto(a) - perto(b) || overall(b) - overall(a))[0];
  return novo ? banco.map((j) => (j.id === sai.id ? novo.id : j.id)) : banco.map((j) => j.id);
}
