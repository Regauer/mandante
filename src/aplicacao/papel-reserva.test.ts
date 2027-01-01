import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { ConversaContrato } from './conversa-contrato';
import { Jogo } from './jogo';
import { papel, PAPEIS } from './negocios';
import { aceitaBanco } from './vestiario';

const jogo = Jogo.novo(pacoteJson as unknown as PacoteUniverso, 11, 'T', (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!); jogo.escolherClube(jogo.ligas()[0].clubes[2]);
const elenco = jogo.elenco(jogo.estado.gestor.clubeId!).filter((j) => j.contrato && !j.emprestimo).sort((a, b) => overall(b) - overall(a));
describe('contratar como reserva', () => {
  it('existe entre o rodízio e a aposta, e custa um pouco mais de salário que o rodízio', () => {
    expect(PAPEIS.map((p) => p.id)).toEqual(['estrela', 'titular', 'rodizio', 'reserva', 'aposta']); expect(papel('reserva').salario).toBeGreaterThan(papel('rodizio').salario); expect(papel('reserva').salario).toBeLessThan(papel('aposta').salario);
  });
  it('quem está no fim da fila aceita, titular recusa, ambicioso do rodízio também', () => {
    const conversa = (j: (typeof elenco)[number], ambicao: number) => { j.pers.ambicao = ambicao; j.contrato!.fim = jogo.estado.temporada; delete j.renovou; return new ConversaContrato(jogo, j, 'renovacao'); };
    const ultimo = elenco.at(-1)!; ultimo.anoNascimento = jogo.estado.temporada - 29; const u = conversa(ultimo, 40); expect(u.esperado()).toBe('reserva'); expect(u.oferecerPapel('reserva').ok).toBe(true);
    const t = conversa(elenco[4], 40); expect(t.esperado()).toBe('titular'); expect(t.oferecerPapel('reserva').ok).toBe(false);
    const r = elenco.find((j) => conversa(j, 40).esperado() === 'rodizio')!; expect(conversa(r, 40).oferecerPapel('reserva').ok).toBe(true); expect(conversa(r, 95).oferecerPapel('reserva').ok).toBe(false);
  });
  it('quem assinou como reserva não perde moral nem reclama por ficar no banco', () => {
    const j = elenco[3]; j.promessa = { papel: 'reserva', desde: 0 }; expect(aceitaBanco(j)).toBe(true); j.promessa = { papel: 'titular', desde: 0 }; expect(aceitaBanco(j)).toBe(false); delete j.promessa; expect(aceitaBanco(j)).toBe(false);
  });
});
