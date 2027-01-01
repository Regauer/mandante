import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { diaDe } from '../nucleo/tempo/datas';
import { Jogo } from './jogo';

const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, 11, 'T', (modosJson as ModoJogo[])[1]);
const eu = j.ligas().find((c) => c.id === 'nac-a')!.clubes[0]; j.escolherClube(eu);
describe('formato das copas', () => {
  it('as supercopas nascem com a temporada, e a do Brasil é em campo neutro', () => {
    const l = j.copas.supercopas(); expect(l.length).toBeGreaterThan(0); const br = l.find((x) => x.copa.id === 'super-bra')!; expect(br.jogos).toHaveLength(1); expect(j.copas.neutro(br.jogos[0])).toBe(true);
    const casas = [br.jogos[0].mandanteId, br.jogos[0].visitanteId].map((x) => j.clube(x).estadio.nome); expect(casas).not.toContain(j.copas.estadio(br.jogos[0]));
  });
  it('ida e volta: a soma decide, a volta vem depois e a final é em campo neutro', () => {
    const e = j.estado, ate = diaDe(e.temporada, 12, 14); let k = 0;
    while (e.dia < ate && k++ < 400) { if (j.continuar(ate).tipo === 'jogo') j.jogarDia(); }
    const voltas = e.partidas.filter((p) => p.ida && p.jogada); expect(voltas.length).toBeGreaterThan(10);
    for (const p of voltas) {
      const ida = e.partidas.find((x) => x.id === p.ida)!; expect(ida.dia).toBeLessThan(p.dia); expect(ida.mandanteId).toBe(p.visitanteId); expect(ida.vencedorId).toBeUndefined();
      const m = p.placar![0] + ida.placar![1], v = p.placar![1] + ida.placar![0]; if (m !== v) { expect(p.vencedorId).toBe(m > v ? p.mandanteId : p.visitanteId); expect(p.penaltis).toBeUndefined(); } else expect(p.penaltis).toBeTruthy();
    }
    const final = e.partidas.find((p) => p.competicaoId === 'copa-br' && p.fase === 'Final')!; expect(final).toBeTruthy(); expect(j.copas.neutro(final)).toBe(true); expect(e.copas!['copa-br'].campeao).toBeTruthy();
    const semi = e.partidas.filter((p) => p.competicaoId === 'copa-br' && /^Semifinal/.test(p.fase!)); expect(semi).toHaveLength(4);
  }, 100000);
});
