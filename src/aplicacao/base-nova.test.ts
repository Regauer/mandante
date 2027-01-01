import { expect, it } from 'vitest';
import bandeiras from '../../dados/bandeiras.json';
import regras from '../../dados/base.json';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/inventado/universo.json';
import tecnico from '../../dados/tecnico.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { TALENTOS } from './vivencia';
import { Jogo } from './jogo';

const novo = () => { const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, 7, 'T', (modosJson as unknown as ModoJogo[])[1]); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[1]); j.clubeDoGestor()!.financas.saldo = 9e7; return j; };
it('olheiro da base: viaja, volta com fichas do país pedido, e a ficha vira garoto', () => {
  const j = novo(), K = j.caca, p = K.paises(); expect(p.length).toBeGreaterThan(20); expect(p[0].distancia).toBe('casa'); for (const x of p) expect(x.codigo, x.pais).not.toBe('');
  const caixa = j.clubeDoGestor()!.financas.saldo, alvo = p.find((x) => x.distancia === 'mundo')!; expect(K.enviar(alvo.pais, 'ataque', 2).ok).toBe(true); expect(j.clubeDoGestor()!.financas.saldo).toBe(caixa - K.custo(alvo.pais, 2)); expect(K.enviar(alvo.pais, 'ataque', 2).ok).toBe(false);
  K.missoes[0].fim = j.estado.dia; K.diario(); expect(K.missoes).toHaveLength(0); expect(K.cartas.length).toBeGreaterThanOrEqual(3); for (const c of K.cartas) { expect(c.jogador.nacionalidade).toBe(alvo.pais); expect(['PD', 'PE', 'ATA']).toContain(c.jogador.posicao); expect(j.base().some((x) => x.id === c.jogador.id)).toBe(false); }
  const n = j.base().length, c = K.cartas[0]; K.virar(c.id); expect(K.trazer(c.id).ok).toBe(true); expect(j.base()).toHaveLength(n + 1); expect(K.cartas.some((x) => x.id === c.id)).toBe(false); K.cartas[0].ate = j.estado.dia - 1; const q = K.cartas.length; K.diario(); expect(K.cartas).toHaveLength(q - 1);
  const t = Jogo.carregar(JSON.stringify(j.estado), pacoteJson as unknown as PacoteUniverso, (modosJson as unknown as ModoJogo[])[1]); expect(t.caca.cartas).toHaveLength(q - 1);
});
it('torneio de juniores: cinco fases, um campeão e números dos garotos', () => {
  const j = novo(); for (const d of j.copinha.dias()) { j.estado.dia = d; j.copinha.diario(); } const c = j.copinha.atual!; expect(c.fases.map((f) => f.length)).toEqual([16, 8, 4, 2, 1]); expect(c.campeao).toBeTruthy(); expect(j.base()[0].sub20!.jogos).toBeGreaterThan(0); j.copinha.diario(); expect(c.fases).toHaveLength(5);
});
it('filosofia da base muda quem chega', () => {
  const conta = (f: string) => { const j = novo(); j.estado.filosofiaBase = f; let n = 0; for (let i = 0; i < 120; i++) if (['ZAG', 'VOL', 'LD', 'LE'].includes(j.criarGaroto(j.estado.gestor.clubeId!, { joia: 0, filosofia: true }).posicao)) n++; return n; }; expect(conta('raca')).toBeGreaterThan(conta('gol') + 20);
});
it('grade de talentos fecha em linhas de quatro e de três, e as opções do técnico não se repetem', () => {
  expect(TALENTOS.length % 12).toBe(0); for (const k of ['cabelos', 'barbas', 'oculos', 'roupas', 'acessorios', 'chapeus', 'marcas', 'sobrancelhas', 'formatos', 'narizes', 'fundos', 'expressoes'] as const) { const l = tecnico[k]; expect(new Set(l.map((x) => x[0])).size).toBe(l.length); expect([7, 6, 5, 4].some((c) => l.length % c === 0), k).toBe(true); }
  for (const m of tecnico.modelos) for (const [k, v] of Object.entries({ cabelos: m.a.cabelo, barbas: m.a.barba, oculos: m.a.oculos, roupas: m.a.roupa, acessorios: m.a.acessorio, chapeus: m.a.chapeu, marcas: m.a.marca, fundos: m.a.fundo, expressoes: m.a.expressao })) expect((tecnico[k as 'barbas']).some((x) => x[0] === v), `${m.nome} ${k} ${v}`).toBe(true);
  for (const m of tecnico.modelos) expect(tecnico.manias.some((x) => x.id === m.a.mania)).toBe(true); for (const p of tecnico.paises) expect((bandeiras.paises as Record<string, string>)[p], p).toBeTruthy(); expect(regras.caca.duracoes).toHaveLength(3);
});
