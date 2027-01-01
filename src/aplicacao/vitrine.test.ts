import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { ResumoTemporada } from '../nucleo/entidades/tipos';
import { recentrar } from '../nucleo/gerador/jogador';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

describe('melhor do mundo para quem joga no Brasil', () => {
  const j = Jogo.novo(universo as unknown as PacoteUniverso, 7, 'Teste', modos[2] as unknown as ModoJogo), e = j.estado, daLiga = (id: string) => { const c = [...e.competicoes[id].clubes].sort((a, b) => j.clube(b).reputacao - j.clube(a).reputacao)[0]; return { c, x: j.elenco(c).find((q) => q.posicao === 'ATA')! }; };
  const br = daLiga('nac-a'), eu = daLiga('eng-1'), poe = (x: typeof br.x, geral: number, gols: number, assistencias: number, nota: number) => { recentrar(x.atr, x.posicao, geral); x.temporada = { ...x.temporada, jogos: 50, gols, assistencias, notaSoma: nota * 50, minutos: 4500 }; };
  const vence = (gols: number, assist: number, nota: number, lib: boolean) => { for (const q of Object.values(e.jogadores)) q.temporada = { ...q.temporada, jogos: 0, gols: 0, assistencias: 0, notaSoma: 0 }; for (const id of ['nac-a', 'eng-1']) for (const c of e.competicoes[id].clubes) for (const q of j.elenco(c).slice(0, 11)) q.temporada = { ...q.temporada, jogos: 30, notaSoma: 6.7 * 30 }; poe(eu.x, 90, 32, 10, 7.5); poe(br.x, 91, gols, assist, nota); const m = (j.premios as unknown as { mundo(r: ResumoTemporada): { id: string; podio: { jogadorId: string }[] }[] }).mundo({ temporada: e.temporada, campeoes: { 'nac-a': br.c, 'eng-1': eu.c, ...(lib ? { lib: br.c } : {}) }, tabelasFinais: {}, acessos: [], rebaixados: [], artilheiros: [] } as unknown as ResumoTemporada); return m.find((q) => q.id === 'premio-ouro')!.podio[0].jogadorId === br.x.id; };
  it('um grande ano no liga nacional não basta; destruir e ganhar o continente, sim', () => { expect(vence(32, 10, 7.5, false)).toBe(false); expect(vence(36, 12, 7.6, true)).toBe(false); expect(vence(62, 22, 8.6, true)).toBe(true); });
});
