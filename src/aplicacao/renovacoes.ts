/** Renovação antecipada nos clubes da máquina: quem importa renova um ano antes, em janeiro, como na vida real. Sem isso, um terço do mundo vivia no último ano de contrato. */
import regras from '../../dados/contrato.json';
import { clamp, criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Jogo } from './jogo';

const R = regras.cedo;
/** `todos`: no começo da carreira, antes de escolher o clube. Contrato pesquisado e confirmado não muda. Devolve quantos renovaram. */
export function renovarCedo(jogo: Jogo, todos = false): number {
  const e = jogo.estado, rng = criarRng(derivarSemente(e.semente, 'renovacoes', e.temporada)), meu = e.gestor.clubeId, t = e.temporada; let n = 0;
  // quem você acompanha ou já está negociando fica como está: a oportunidade é sua
  const poupa = new Set([...(e.observados ?? []), ...(e.preContratos ?? []).map((p) => p.jogadorId), ...Object.keys(e.conversas ?? {}).map((k) => k.split(':').at(-1)!), ...(e.acordos ?? []).map((a) => a.jogadorId)]);
  for (const c of Object.values(e.clubes)) {
    if (!todos && c.id === meu) continue; const elenco = jogo.elenco(c.id); if (!elenco.some((j) => j.contrato?.fim === t)) continue;
    [...elenco].sort((a, b) => overall(b) - overall(a)).forEach((j, i) => {
      if (!j.contrato || j.contrato.fim !== t || j.emprestimo || j.contratoCerto || poupa.has(j.id)) return; const idade = jogo.idade(j), base = i < 11 ? R.titular : i < 18 ? R.opcao : i < 25 ? R.reserva : R.resto;
      if (!rng.chance(clamp(base - Math.max(0, idade - R.idade) * R.porAno, 0, 1))) return; const [a, b] = idade <= R.jovemAte ? R.anosJovem : idade <= R.idade ? R.anos : R.anosVeterano;
      j.contrato = { salario: Math.max(j.contrato.salario, jogo.salarioNaRenovacao(j, c, elenco)), fim: t + rng.int(a, b) }; n++;
    });
  }
  return n;
}
