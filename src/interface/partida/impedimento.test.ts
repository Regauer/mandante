import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import type { ModoJogo } from '../../nucleo/entidades/modo';
import type { PacoteUniverso } from '../../nucleo/gerador/pacote';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Cena } from './cena';
import { Condutor } from './condutor';

type Ag = { id: string; lado: 0 | 1; x: number; vaga: { pos: string } };
interface Interno { soltar: (...a: unknown[]) => number; parada: number; dono: Ag | null; agentes: Ag[]; bola: { x: number; y: number } }
describe('impedimento', () => {
  const j = Jogo.novo(universo as unknown as PacoteUniverso, 9, 'T', modos[1] as unknown as ModoJogo), cs = Object.values(j.estado.clubes).sort((a, b) => b.reputacao - a.reputacao); let passes = 0, apitos = 0; const errados: string[] = [];
  for (let n = 1; n < 5; n++) {
    const v = criarAmistoso(j, cs[n].id, cs[n + 4].id, null, n), cena = new Cena(([0, 1] as const).map((l) => { const g = vagasDaTatica(v.entradas[l].tatica); return { clube: v.clube(l), jogadores: v.inicial[l].map((t) => ({ jogador: t.jogador, vaga: g[t.vaga], i: t.vaga })), tatica: () => v.entradas[l].tatica }; })), dentro = cena as unknown as Interno; let fim = false;
    const c = new Condutor(v, cena, { corrido: () => true, pulo() {}, penalti() { v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); }, momento: (e) => ['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.1, registrar: (e) => { if (e.tipo === 'fim') fim = true; } });
    // a conta da regra, feita por fora: posição de todos no instante em que a bola sai do pé
    let foto: { de: Ag; livre: boolean; a: Map<string, number>; visto: boolean } | null = null; const soltar = dentro.soltar.bind(cena);
    dentro.soltar = (...a) => { const d = dentro.dono; foto = null; if (d) { const dir = d.lado === 0 ? 1 : -1, def = dentro.agentes.filter((o) => o.lado !== d.lado).map((o) => o.x * dir).sort((p, q) => q - p), lim = Math.max(def[1], dentro.bola.x * dir, 52.5 * dir), naMao = cena.naMao, /* lateral: dali não há impedimento */ livre = naMao || dentro.parada > 0 && (Math.min(dentro.bola.y, 68 - dentro.bola.y) < 0.7 || d.vaga.pos === 'GOL'); foto = { de: d, livre, visto: false, a: new Map(dentro.agentes.filter((o) => o.lado === d.lado && o !== d).map((o) => [o.id, o.x * dir - lim])) }; } return soltar(...a); };
    cena.aoSom = (s) => { if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar(); if (s !== 'apito') return; c.apitou(); if (!cena.sinal?.texto.startsWith('Impedido')) return; apitos++; const m = foto?.a.get(cena.sinal.quem.id) ?? -99; if (m <= 0) errados.push(`apito com ele ${m.toFixed(1)} m`); if (foto) foto.visto = true; };
    for (let k = 0; !fim && k < 27000; k++) { cena.passo(1 / 30); c.passo(1 / 30); const f = foto as { de: Ag; livre: boolean; a: Map<string, number>; visto: boolean } | null, d = dentro.dono; if (f && !f.visto && d && d !== f.de) { f.visto = true; if (d.lado === f.de.lado && !f.livre) { passes++; const m = f.a.get(d.id) ?? -99; if (m > 0.05) errados.push(`recebeu ${m.toFixed(1)} m à frente`); } } }
  }
  it('ninguém recebe impedido e só se apita quem estava à frente no instante do passe', () => { expect(passes).toBeGreaterThan(400); expect(apitos).toBeGreaterThan(3); expect(errados).toEqual([]); });
});
