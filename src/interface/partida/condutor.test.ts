import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import type { EventoPartida } from '../../nucleo/entidades/tipos';
import type { ModoJogo } from '../../nucleo/entidades/modo';
import type { PacoteUniverso } from '../../nucleo/gerador/pacote';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Cena } from './cena';
import { Condutor } from './condutor';

const jogo = Jogo.novo(universo as unknown as PacoteUniverso, 9, 'T', modos[1] as unknown as ModoJogo), clubes = Object.values(jogo.estado.clubes).sort((a, b) => b.reputacao - a.reputacao);
/** Passa uma partida inteira sem tela, em quadros de 1/30 s, na velocidade pedida. */
function partida(vel: number, corrido = true, n = 1) {
  const v = criarAmistoso(jogo, clubes[n - 1].id, clubes[n + 3].id, null, n), registrados: EventoPartida[] = [], vistos: EventoPartida[] = []; let fim = false, tela = 0, maior = 0, preso = 0, parado = 0, pulo = 0; const foraDoMinuto: string[] = [];
  const cena = new Cena(([0, 1] as const).map((l) => { const vagas = vagasDaTatica(v.entradas[l].tatica); return { clube: v.clube(l), jogadores: v.inicial[l].map((t) => ({ jogador: t.jogador, vaga: vagas[t.vaga], i: t.vaga })), tatica: () => v.motor.situacao(l).tatica }; }));
  const c = new Condutor(v, cena, { corrido: () => corrido, pulo() {}, penalti() {}, momento: (e) => ['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.05, registrar: (e, mudo) => { registrados.push(e); if (!mudo) { vistos.push(e); if (['gol', 'defesa', 'fora', 'bloqueio', 'falta', 'amarelo', 'vermelho', 'penalti'].includes(e.tipo) && Math.floor(c.relogio / 60) !== e.min - 1) foraDoMinuto.push(`${e.tipo} ${e.min}`); } if (e.tipo === 'fim') fim = true; } });
  cena.aoSom = (s) => { if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar(); if (s === 'apito') c.apitou(); };
  while (!fim && tela < 1500) { const r = c.mostrador, d = 1 / 30; for (let resta = d * vel; resta > 0; resta -= 1 / 45) cena.passo(Math.min(1 / 45, resta)); c.passo(d * vel); tela += d; const v = c.mostrador - r; if (v < -1 && c.ultimo?.tipo !== 'intervalo') pulo++; parado = v < 0.3 * d * vel ? parado + d * vel : 0; if (parado > 4) preso += d; maior = Math.max(maior, parado); }
  return { tela, maior, preso: preso / tela, pulo, foraDoMinuto, registrados, vistos, eventos: v.eventos };
}
describe('condutor da partida', () => {
  const um = partida(1), cinco = partida(5), outros = [um, partida(1, true, 2), partida(1, true, 3)];
  it('todo lance que aparece entra no minuto certo do placar, em qualquer velocidade', () => { const L = [...outros, cinco]; expect(L.reduce((s, p) => s + p.preso, 0) / L.length, 'relógio segurando o minuto, na média').toBeLessThan(0.03); for (const p of [...outros, cinco]) { expect(p.foraDoMinuto).toEqual([]); expect(p.pulo).toBe(0); expect(p.preso, 'parte do jogo com o relógio quase parado').toBeLessThan(0.05); expect(p.maior).toBeLessThan(22); /* dois lances no mesmo minuto: ele espera o segundo */ } });
  it('a velocidade encurta a partida na mesma proporção', () => { expect(um.tela).toBeGreaterThan(500); expect(um.tela / cinco.tela).toBeGreaterThan(4.2); expect(um.tela / cinco.tela).toBeLessThan(5.8); });
  it('nenhum lance se perde nem muda de ordem, e todo gol aparece na tela', () => { for (const p of [um, cinco, partida(1, false)]) { expect(p.registrados).toEqual(p.eventos.slice(0, p.registrados.length)); expect(p.registrados).toHaveLength(p.eventos.length); expect(p.vistos.filter((e) => e.tipo === 'gol')).toHaveLength(p.eventos.filter((e) => e.tipo === 'gol').length); } });
});
