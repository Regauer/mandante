import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

/** Um clube pequeno, com o caixa muito abaixo do limite em todo fechamento de mês. */
function quebrado(falencia: ModoJogo['falencia'], meses: number) {
  const j = Jogo.novo(universo as unknown as PacoteUniverso, 3, 'T', { ...(modos[2] as unknown as ModoJogo), falencia, limiteDemissaoJogo: 0, limiteDemissaoFim: 0 }), id = j.ligas().find((c) => c.id === 'nac-a')!.clubes[19]; j.escolherClube(id);
  const c = j.estado.clubes[id], fecha = (j as unknown as { verificarInsolvencia(c: typeof j.estado.clubes[string]): void }); for (let m = 0; m < meses && j.estado.gestor.clubeId === id; m++) { c.financas.saldo = -400_000_000; fecha.verificarInsolvencia(c); }
  return { j, id, c };
}
describe('se o dinheiro acabar', () => {
  it('"Diretoria salva" salva de novo na mesma temporada, sem encerrar a carreira', () => {
    const { j, id, c } = quebrado('resgate', 9); expect(j.estado.gestor.carreiraEncerrada).toBeUndefined(); expect(j.estado.gestor.clubeId).toBe(id);
    expect(j.estado.caixa.filter((m) => m.titulo === 'A diretoria interveio').length).toBeGreaterThan(1); expect(c.financas.dividas!.filter((d) => d.acordo).length).toBe(1);
  }, 120000);
  it('"Renegocia" não encerra, junta tudo num acordo e a dívida não vira bola de neve', () => {
    const { j, id, c } = quebrado('renegociar', 9), receita = -j.limiteCredito(c) / 4; expect(j.estado.gestor.clubeId).toBe(id); const a = c.financas.dividas!.filter((d) => d.acordo); expect(a.length).toBe(1); expect(a[0].saldoDevedor).toBeLessThan(receita * 32);
  }, 120000);
  it('"Fim da carreira" continua encerrando', () => { const { j } = quebrado('fimDeCarreira', 5); expect(j.estado.gestor.carreiraEncerrada).toContain('falência'); }, 120000);
  it('carreira que o jogo antigo encerrou com "Diretoria salva" volta a abrir', () => { const { j } = quebrado('resgate', 1); j.estado.gestor.carreiraEncerrada = 'O clube decretou falência'; expect(Jogo.carregar(j.serializar(), universo as unknown as PacoteUniverso, modos[2] as unknown as ModoJogo).estado.gestor.carreiraEncerrada).toBeUndefined(); }, 120000);
});
