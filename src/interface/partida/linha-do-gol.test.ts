import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import type { ModoJogo } from '../../nucleo/entidades/modo';
import type { EventoPartida } from '../../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../../nucleo/gerador/pacote';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Cena } from './cena';

const pacote = { ...universo, competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA') } as unknown as PacoteUniverso, jogo = Jogo.novo(pacote, 5, 'Teste', modos[1] as unknown as ModoJogo), ids = jogo.ligas()[0].clubes;
let chutes = 0;
/** Encena um chute que termina assim e diz se a bola foi vista dentro da rede, na altura em que aparece na tela. */
function entrou(tipo: 'gol' | 'fora' | 'defesa' | 'bloqueio', n: number, xg: number): boolean | null {
  let chutou = false;
  const v = criarAmistoso(jogo, ids[n % 18], ids[(n % 18) + 1], null, n), g = ([0, 1] as const).map((l) => vagasDaTatica(v.entradas[l].tatica)), cena = new Cena(([0, 1] as const).map((l) => ({ clube: v.clube(l), jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[l][x.vaga], i: x.vaga })), tatica: () => v.entradas[l].tatica })));
  const acha = (l: 0 | 1, p: string[]) => v.inicial[l].find((x) => p.includes(g[l][x.vaga].pos))!.jogador.id, chuta = acha(0, ['ATA', 'PD', 'PE']), outro = acha(1, tipo === 'defesa' ? ['GOL'] : ['ZAG']), contra = tipo === 'defesa' || tipo === 'bloqueio';
  const e = { min: 10, seg: 0, tipo, lado: contra ? 1 : 0, jogadorId: contra ? outro : chuta, outroId: contra ? chuta : undefined, x: 80 + (n % 5) * 4, y: 12 + ((n * 17) % 76), xg } as unknown as EventoPartida, esc = { ...e, tipo: 'escanteio', lado: 0, jogadorId: chuta, outroId: undefined } as unknown as EventoPartida;
  for (let k = 0; k < 90; k++) cena.passo(1 / 30); cena.executar(e, contra ? [esc] : [], v.jogador); let dentro = false; cena.aoSom = (s) => { if (s === 'chute') chutou = true; };
  for (let k = 0; k < 30 * 40; k++) { cena.passo(1 / 30); const b = cena.bola, alem = Math.max(-b.x, b.x - 105); if (alem > 0 && alem < 2.4 && Math.abs(b.y + b.z * 0.55 - 34) < 3.66) dentro = true; } if (!chutou) return null; chutes++; return dentro;
}
describe('linha do gol', () => {
  it('sem gol, a bola nunca aparece dentro da rede; com gol, sempre', () => {
    for (let n = 0; n < 14; n++) for (const tipo of ['fora', 'defesa', 'bloqueio'] as const) expect(entrou(tipo, n, n % 3 ? 0.08 : 0.3), `${tipo} ${n}`).not.toBe(true);
    for (let n = 0; n < 14; n++) expect(entrou('gol', n, 0.3), `gol ${n}`).not.toBe(false);
    expect(chutes).toBeGreaterThan(28); // 56 lances: em alguns o time ainda está trabalhando a bola quando acabam os 40 s vistos
  });
});
