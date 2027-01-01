import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';
import { renovarCedo } from './renovacoes';

const novo = (s: number) => Jogo.novo(pacoteJson as unknown as PacoteUniverso, s, 'T', (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!);
const noFim = (j: Jogo) => { const l = Object.values(j.estado.jogadores).filter((x) => x.clubeId && x.contrato); return l.filter((x) => x.contrato!.fim <= j.estado.temporada).length / l.length; };
describe('contratos no fim pelo mundo', () => {
  it('pouca gente começa o ano no último contrato, e quem importa quase nunca', () => { for (const s of [3, 8, 21]) { const p = noFim(novo(s)); expect(p).toBeGreaterThan(0.03); expect(p).toBeLessThan(0.2); } });
  it('não mexe no seu elenco, em quem você observa nem em contrato confirmado', () => {
    const j = novo(5), [meu, outro] = j.ligas()[0].clubes; j.escolherClube(meu); const t = j.estado.temporada, el = j.elenco(outro); for (const x of [...j.elenco(meu), ...el]) if (x.contrato) x.contrato.fim = t; const visto = el[0], certo = el[1]; j.estado.observados = [visto.id]; certo.contratoCerto = true;
    expect(renovarCedo(j)).toBeGreaterThan(5); expect(j.elenco(meu).every((x) => !x.contrato || x.contrato.fim === t)).toBe(true); expect(visto.contrato!.fim).toBe(t); expect(certo.contrato!.fim).toBe(t); expect(el.filter((x) => x.contrato!.fim > t).length).toBeGreaterThan(el.length * 0.3);
  });
});
