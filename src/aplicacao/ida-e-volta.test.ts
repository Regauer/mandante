import { expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import pacote from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const novo = (s = 11) => { const j = Jogo.novo(pacote as unknown as PacoteUniverso, s, 'T', (modos as unknown as ModoJogo[])[1]); j.escolherClube(j.ligas()[0].clubes[2]); return j; };
it('fase que atrasa nunca marca jogo no passado, e a volta vem depois da ida', () => {
  const j = novo(), c = j.copas as unknown as { dataDoJogo(b: number, x: string, y: string, de?: number, ate?: number, ida?: number): number }, [a, b] = j.ligas()[0].clubes; j.estado.dia += 60;
  for (const atraso of [0, 5, 20, 40]) { const d = c.dataDoJogo(j.estado.dia - atraso, a, b, -3, 9); expect(d).toBeGreaterThan(j.estado.dia + 2); expect(c.dataDoJogo(Math.max(j.estado.dia - atraso, d + 3), a, b, 0, 14, d)).toBeGreaterThan(d + 1); }
});
it('durante a temporada, nenhum jogo fica para trás sem ser jogado', () => {
  const j = novo(); let k = 0; while (k++ < 400) { const p = j.continuar(); if (p.tipo === 'jogo') j.jogarDia(); else if (p.tipo === 'fimTemporada') break; expect(j.estado.partidas.filter((q) => !q.jogada && q.dia < j.estado.dia)).toHaveLength(0); for (const v of j.estado.partidas) if (v.ida) expect(j.estado.partidas.find((x) => x.id === v.ida)!.dia).toBeLessThan(v.dia); }
}, 180000);
it('carreira salva com a ida esquecida no passado volta ao normal', () => {
  const j = novo(), p = j.estado.partidas.find((x) => !x.jogada && x.dia > j.estado.dia + 5)!; const volta = { ...p, id: 'volta', mandanteId: p.visitanteId, visitanteId: p.mandanteId, ida: p.id, dia: p.dia + 7 }; p.jogoDeIda = true; j.estado.partidas.push(volta); j.estado.dia = p.dia + 2; j.copas.remarcarPerdidas(); expect(p.dia).toBeGreaterThan(j.estado.dia); expect(volta.dia).toBeGreaterThan(p.dia);
  p.dia = j.estado.dia - 9; volta.jogada = true; j.copas.remarcarPerdidas(); expect(j.estado.partidas.includes(p)).toBe(false);
});
