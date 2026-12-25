import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import TROCAS from '../../../dados/trocas.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import { Jogo } from '../../aplicacao/jogo';
import type { ModoJogo } from '../entidades/modo';
import type { PacoteUniverso } from '../gerador/pacote';

const jogo = Jogo.novo(universo as unknown as PacoteUniverso, 7, 'Teste', modos[1] as unknown as ModoJogo), ids = jogo.ligas()[0].clubes;
const ate = (min: number, auto = false) => { const v = criarAmistoso(jogo, ids[0], ids[1], 0, 3); v.motor.trocasAuto = auto; for (const p of (v.motor as unknown as { times: { emCampo: { cond: number }[] }[] }).times[0].emCampo) p.cond = 84; v.motor.mudarTatica(0, { pressao: 'alta', ritmo: 'rapido' }); while ((v.motor as unknown as { t: number }).t < min * 60 && v.motor.passo()) if (v.motor.esperandoPenalti) v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); return v; };
describe('trocas por cansaço', () => {
  it('sugere o cansado com um reserva que joga na posição, sem mexer na partida; recusar faz a sugestão sumir', () => {
    expect(ate(40).trocasSugeridas()).toHaveLength(0);
    const v = ate(75), l = v.trocasSugeridas(), banco = v.motor.situacao(0).banco; expect(l.length).toBeGreaterThan(0); expect(v.motor.situacao(0).subsFeitas).toBe(0);
    for (const s of l) { expect(s.cond).toBeLessThan(TROCAS.folego + 1); expect(s.entra.posicao).not.toBe('GOL'); expect(banco).toContain(s.entra); } expect(new Set(l.map((s) => s.entra)).size).toBe(l.length);
    v.recusarTroca(l[0].sai.id, l[0].cond); expect(v.trocasSugeridas().some((s) => s.sai === l[0].sai)).toBe(false);
    expect(v.motor.trocar(0, l[0].sai.id, l[0].entra.id)).toBe(true); expect(v.motor.situacao(0).subsFeitas).toBe(1);
  });
  it('no automático o seu time troca sozinho; desligado, não', () => { expect(ate(84).motor.situacao(0).subsFeitas).toBe(0); expect(ate(84, true).motor.situacao(0).subsFeitas).toBeGreaterThan(0); });
});
