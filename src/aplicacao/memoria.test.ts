import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import eventos from '../../dados/eventos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';
import { SONHOS } from './memoria';

const novo = (s = 4) => { const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, s, 'T', (modosJson as ModoJogo[])[1]); j.escolherClube(j.ligas()[0].clubes[1]); return j; };
const jogar = (j: Jogo, n: number) => { let k = 0; while (n > 0 && k++ < 200) { if (j.continuar().tipo === 'jogo') { j.jogarDia(); n--; } } };
describe('memória da carreira', () => {
  it('conta o que aconteceu nos jogos, guarda momentos e mostra o que mudou', () => {
    const j = novo(), g = j.estado.gestor, gid = g.clubeId!; jogar(j, 14); const js = j.partidasDoClube(gid).filter((p) => p.jogada && p.placar), meu = (p: (typeof js)[number]) => p.placar![p.mandanteId === gid ? 0 : 1], deles = (p: (typeof js)[number]) => p.placar![p.mandanteId === gid ? 1 : 0];
    expect(j.memoria.valor('gols')).toBe(js.reduce((s, p) => s + meu(p), 0)); expect(j.memoria.valor('vitorias')).toBe(js.filter((p) => meu(p) > deles(p)).length); expect(j.memoria.valor('semSofrer')).toBe(js.filter((p) => !deles(p)).length);
    expect(j.memoria.depoisDoJogo(js.at(-1)!).length).toBeGreaterThan(0); for (const [, l] of j.memoria.album()) expect(l.length).toBeLessThanOrEqual(8);
  });
  it('quem você vendeu vira assunto quando volta contra você', () => {
    const j = novo(), gid = j.estado.gestor.clubeId!, x = j.elenco(gid)[5], outro = j.ligas()[0].clubes[3]; j.memoria.saiu(x, 1e6, 'venda'); x.clubeId = outro; j.invalidarElencos(); expect(j.memoria.exNo(outro)[0].j.id).toBe(x.id);
    const p = { ...j.partidasDoClube(gid).find((q) => q.mandanteId === outro || q.visitanteId === outro)!, jogada: true, placar: [1, 1] as [number, number], gols: [{ minuto: 10, clubeId: outro, jogadorId: x.id, assistenciaId: null, tipo: 'normal' as const }] }; expect(j.memoria.reencontro(p)).toContain(x.apelido);
    j.memoria.aposJogo(p); expect(j.memoria.valor('golsDeEx')).toBe(1); expect(j.estado.caixa.some((m) => m.titulo.startsWith('Lei do ex'))).toBe(true); expect(j.conquistas.tem('leiDoEx')).toBe(true);
  });
  it('sonho: três opções, progresso e prêmio ao realizar', () => {
    const j = novo(), g = j.estado.gestor, l = j.memoria.opcoesDeSonho(); expect(l).toHaveLength(3); expect(j.memoria.opcoesDeSonho().map((s) => s.id)).toEqual(l.map((s) => s.id));
    j.memoria.sonhar('davi'); expect(j.memoria.sonho!.realizado).toBe(false); const fama = g.reputacao; j.memoria.soma('zebras', 25); j.memoria.conferir(); expect(g.sonhosFeitos).toEqual(['davi']); expect(g.sonho).toBeUndefined(); expect(g.reputacao).toBeGreaterThan(fama); expect(j.memoria.opcoesDeSonho().some((s) => s.id === 'davi')).toBe(false);
    for (const s of SONHOS) expect(Number.isFinite(j.memoria.valor(s.conta))).toBe(true);
  });
  it('acontecimento com gatilho só aparece na hora certa, e todo texto está completo', () => {
    const j = novo(), v = j.vivencia as unknown as { situacao(): Set<string> }, sabe = new Set(['goleada', 'venceuClassico', 'vitorias', 'derrotas', 'invicto', 'vesperaClassico', 'semJogo', 'lider', 'zona', 'craqueFora', 'garotoJogando', 'jejum', 'cartoes', 'contratoAcaba', 'caixaCheio', 'caixaVazio', 'reforco', 'fimDeAno', 'inverno', 'verao']);
    for (const s of v.situacao()) expect(sabe.has(s)).toBe(true); const ids = new Set<string>(); for (const e of eventos.eventos as { id: string; gatilho?: string; quem: string; texto: string; titulo: string; opcoes: { rotulo: string; saida: string }[] }[]) { expect(ids.has(e.id)).toBe(false); ids.add(e.id); if (e.gatilho) expect(sabe.has(e.gatilho)).toBe(true); if (e.quem === 'nenhum') expect(`${e.titulo}${e.texto}`).not.toContain('{j}'); expect(e.opcoes.length).toBeGreaterThanOrEqual(2); }
  });
  it('trocar o desafio só uma vez por mês em cada nível', () => {
    const j = novo(), v = j.vivencia; jogar(j, 3); v.criarDesafios(); const d = j.estado.desafios!.find((x) => x.nivel === 'medio')!; expect(v.podeTrocar(d)).toBe(true); v.trocarDesafio(d.id, 'medio'); const n = j.estado.desafios!.find((x) => x.nivel === 'medio')!; expect(v.podeTrocar(n)).toBe(false); expect(j.estado.desafios!.filter((x) => x.nivel === 'medio')).toHaveLength(1);
  });
});
