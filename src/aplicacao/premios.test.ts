import { beforeAll, describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import type { ResumoTemporada } from '../nucleo/entidades/tipos';
import { funcoesDa, notaFuncao } from '../nucleo/entidades/funcoes';
import { POSICOES } from '../nucleo/entidades/tipos';
import { Jogo } from './jogo';

const pacote = { ...universo, competicoes: universo.competicoes.filter((c) => ['BRA', 'ENG', 'RUS'].includes((c as { pais?: string }).pais ?? 'BRA')) } as unknown as PacoteUniverso, modo = modos[2] as unknown as ModoJogo;
const novo = () => { const j = Jogo.novo(pacote, 7, 'Teste', modo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[9]); return j; };

describe('líderes e prêmios', () => {
  let g: Jogo; beforeAll(() => { g = novo(); for (const p of g.estado.partidas.filter((x) => ['rus-1', 'eng-1'].includes(x.competicaoId)).slice(0, 260)) (g as unknown as { simularUma(p: unknown, d: boolean): void }).simularUma(p, false); });
  it('cada campeonato tem a própria conta, e a soma bate com o total do jogador', () => {
    for (const j of Object.values(g.estado.jogadores)) { const s = Object.values(j.porComp ?? {}).reduce((a, n) => [a[0] + n[0], a[1] + n[1], a[2] + n[2]], [0, 0, 0]); expect(s).toEqual([j.temporada.jogos, j.temporada.gols, j.temporada.assistencias]); }
    const gols = g.premios.lideres('rus-1', 'gols'), liga = new Set(g.estado.competicoes['rus-1'].clubes); expect(gols.length).toBeGreaterThan(5); for (const [i, x] of gols.entries()) { expect(liga.has(x.j.clubeId!)).toBe(true); if (i) expect(x.valor).toBeLessThanOrEqual(gols[i - 1].valor); }
    const doJogo = g.estado.partidas.filter((p) => p.competicaoId === 'rus-1' && p.jogada).flatMap((p) => p.gols ?? []).filter((x) => x.tipo !== 'contra' && x.jogadorId === gols[0].j.id).length; expect(gols[0].valor).toBe(doJogo);
    for (const x of g.premios.lideres('eng-1', 'semSofrer')) expect(x.j.posicao).toBe('GOL'); const medias = g.premios.lideres('eng-1', 'media'); expect(medias[0].valor).toBeGreaterThan(6.8); expect(medias[0].valor).toBeLessThan(10);
  });
  it('a artilharia da copa junta grupos e mata-mata', () => { const grupo = Object.values(g.estado.competicoes).find((c) => c.continental)!; expect(g.premios.chave(grupo.id)).toBe(grupo.continental!.copa); expect(g.premios.chave('copa-br')).toBe('copa-br'); });
  it('carreira de antes ganha os líderes a partir dos jogos já feitos', () => {
    const antes = g.premios.lideres('rus-1', 'gols', 5).map((x) => [x.j.id, x.valor]); const cru = JSON.parse(g.serializar()); for (const j of Object.values(cru.jogadores) as { porComp?: unknown }[]) delete j.porComp; delete cru.contaPorComp;
    const k = Jogo.carregar(JSON.stringify(cru), pacote, modo), l = k.premios.lideres('rus-1', 'gols', 40); for (const [id, v] of antes) expect(l.find((x) => x.j.id === id)?.valor).toBe(v); expect(k.premios.lideres('eng-1', 'media', 3)).toHaveLength(3);
  });
  it('prêmios do ano: pódio, currículo, notícia e registro de quem é seu', () => {
    const meu = g.elenco(g.estado.gestor.clubeId!).filter((j) => j.posicao === 'ATA')[0]; meu.temporada = { ...meu.temporada, jogos: 40, minutos: 3600, gols: 60, assistencias: 20, notaSoma: 380 }; meu.porComp = { 'nac-a': [38, 55, 18, 361, 0] };
    const resumo = { temporada: 2027, campeoes: { 'nac-a': meu.clubeId!, 'eng-1': g.estado.competicoes['eng-1'].clubes[0] }, tabelasFinais: {}, acessos: [], rebaixados: [], artilheiros: {}, premios: { 'nac-a': g.conquistas.premios('nac-a', g.elencoDaCompeticao('nac-a')), 'eng-1': g.conquistas.premios('eng-1', g.elencoDaCompeticao('eng-1')) } } as unknown as ResumoTemporada;
    g.premios.entregar(resumo); const ganhou = g.estado.gestor.premiados!.filter((p) => p.jogadorId === meu.id).map((p) => p.id); expect(ganhou).toEqual(expect.arrayContaining(['craque', 'artilheiro', 'premio-ouro', 'premio-america'])); expect(meu.premios!.length).toBe(ganhou.length);
    for (const m of resumo.mundo!) { expect(m.podio.length).toBeGreaterThan(0); expect(new Set(m.podio.map((x) => x.jogadorId)).size).toBe(m.podio.length); } const n = g.estado.caixa.filter((m) => m.sobreId === meu.id); expect(n.length).toBeGreaterThan(1); expect(n.every((m) => m.importante)).toBe(true);
  });
});

describe('ordenar por função', () => {
  it('toda posição tem funções, e a melhor em dividida é mesmo quem desarma mais forte', () => {
    for (const p of POSICOES) expect(funcoesDa(p).length).toBeGreaterThanOrEqual(5); expect(funcoesDa('ZAG').map((f) => f.nome)).toContain('Dividida'); expect(funcoesDa('LD').map((f) => f.nome)).toContain('Cruzamento');
    const forte = { desarme: 90, forca: 80, agressividade: 70 } as Record<string, number>, ler = (a: string) => forte[a] ?? 50; expect(notaFuncao('dividida', ler)).toBeCloseTo(82.5); expect(notaFuncao('aereo', ler)).toBe(50);
  });
});
