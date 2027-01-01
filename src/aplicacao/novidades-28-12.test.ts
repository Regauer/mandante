/** Novidades de 28/12: estilos, jeito dos rivais, características do técnico, semana da decisão, reta final e lesões. */
import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import lesoes from '../../dados/lesoes.json';
import pacoteJson from '../../dados/universos/inventado/universo.json';
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { efeitoDosEstilos } from '../nucleo/motor-partidas/estilos';
import { Motor } from '../nucleo/motor-partidas/motor';
import { recuperarDia } from '../nucleo/desenvolvimento/evolucao';
import { FORMACOES, LISTA_FORMACOES } from '../nucleo/tatica/formacoes';
import { vontadeDeIr } from '../nucleo/tatica/jogadas';
import { AJUSTES, opcaoAtual } from './comeco';
import { LIVRES, PREPAROS } from './decisao';
import { dinheiro, Jogo } from './jogo';
import { efeitoDosTracos, TRACOS } from './tracos-tecnico';

const modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!, pacote = pacoteJson as unknown as PacoteUniverso, novo = (rivais: ModoJogo['rivais'] = 'normal') => { const j = Jogo.novo(pacote, 21, 'T', { ...modo, rivais }); j.escolherClube(j.ligas()[0].clubes[3]); return j; };

describe('estilos de jogo', () => {
  it('são 32, todo mundo tem estilo possível, e o efeito soma e nunca é grande', () => {
    const l = Object.keys(CARACTERISTICAS) as Caracteristica[]; expect(l.length).toBe(32); for (const p of ['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA']) expect(l.filter((c) => (CARACTERISTICAS[c].posicoes as readonly string[]).includes(p)).length).toBeGreaterThanOrEqual(4);
    const e = efeitoDosEstilos(['zagueiroConstrutor', 'xerife']); expect(e.passe).toBe(3); expect(e.bote).toBe(2.5); expect(efeitoDosEstilos([]).folego).toBe(1); for (const c of l) { const x = efeitoDosEstilos([c]); expect(Math.abs(x.passe)).toBeLessThanOrEqual(5); expect(x.folego).toBeGreaterThan(0.8); }
  });
  it('a ultrapassagem depende de quem corre', () => { expect(vontadeDeIr('ultrapassagem', 'lateral', ['lateralApoiador'])).toBe(1); expect(vontadeDeIr('ultrapassagem', 'lateral', ['lateralMarcador'])).toBeLessThan(0.2); expect(vontadeDeIr('ultrapassagem', 'lateral', [])).toBeGreaterThan(0.4); });
});

describe('carreira antiga', () => {
  it('recebe os estilos pesquisados sem perder o que foi treinado nem mudar o geral', () => {
    const j = novo(), g = j.elenco(j.estado.gestor.clubeId!).find((x) => x.posicao === 'ZAG')!, p = structuredClone(pacote), r = p.clubesReais!.flatMap((c) => c.jogadores).find((x) => x.nome === g.nome && x.anoNascimento === g.anoNascimento)!; r.caracteristicas = ['zagueiroConstrutor', 'antecipa']; p.revisao = 8;
    g.caracteristicas = ['xerife']; j.estado.revisaoPacote = 7; const antes = JSON.stringify(g.atr), k = Jogo.carregar(j.serializar(), p, modo).estado.jogadores[g.id]; expect(k.caracteristicas).toEqual(['xerife', 'zagueiroConstrutor', 'antecipa']); expect({ ...k.atr, lideranca: 0 }).toEqual({ ...JSON.parse(antes), lideranca: 0 });
  });
});

describe('rivais', () => {
  it('no ajuste "sempre igual" repetem o plano; em "bem variados" mudam', () => {
    const conta = (r: ModoJogo['rivais']) => { const j = novo(r), ids = j.ligas()[0].clubes.slice(5, 11); let n = 0; for (const id of ids) n += new Set(Array.from({ length: 12 }, (_, k) => { const t = j.tecnico.avulso(id, ids[0] === id ? ids[1] : ids[0], `x${k}`).tatica; return `${t.formacao}${t.estilo}${t.pressao}`; })).size; return n / ids.length; };
    const fixo = conta('fixo'), solto = conta('dinamico'); expect(fixo).toBeLessThan(5); expect(solto).toBeGreaterThan(fixo + 1);
  });
  it('todo modo de jogo cai numa opção pronta de cada ajuste', () => { const a = AJUSTES.find((x) => x.id === 'rivais')!; for (const m of modosJson as ModoJogo[]) expect(opcaoAtual(a, m)).toBeGreaterThanOrEqual(0); });
  it('quem repete a mesma tática é estudado', () => {
    const j = novo('dinamico'), g = j.estado.gestor.clubeId!, clube = j.clube(g); clube.tatica = { ...clube.tatica, estilo: 'direto' }; const feitas = j.partidasDoClube(g).slice(0, 5); for (const p of feitas) { p.jogada = true; p.placar = [1, 0]; p.taticaGestor = { mentalidade: 'equilibrada', pressao: 'media', linha: 'media', ritmo: 'normal', estilo: 'direto' }; }
    const l = j.partidasDoClube(g).slice(5, 25).map((p) => j.tecnico.plano(p.mandanteId === g ? p.visitanteId : p.mandanteId, p)); expect(l.filter((x) => x.preparou).length).toBeGreaterThan(l.length * 0.4);
  });
});

describe('técnico', () => {
  it('cada característica tem um lado bom e um ruim, e no máximo duas contam', () => { expect(TRACOS.length % 3).toBe(0); for (const t of TRACOS) { expect(t.bom && t.ruim).toBeTruthy(); expect(Object.keys(t.muda).length).toBeGreaterThanOrEqual(2); } expect(efeitoDosTracos(undefined, 'treino')).toBe(1); expect(efeitoDosTracos(['estudioso', 'bolaParada', 'resenha'], 'treino')).toBeCloseTo(1.08 * 0.95); expect(efeitoDosTracos(['resenha'], 'moral')).toBeGreaterThan(0); });
  it('a preparação vale uma vez por jogo grande e muda o elenco', () => {
    const j = novo(), g = j.estado.gestor.clubeId!, p = j.proximaPartida(g)!; p.fase = 'Final'; p.dia = j.estado.dia + 4; const s = j.decisao.semana(); expect(s?.partida.id).toBe(p.id); for (const x of j.elenco(g)) x.condicao = 80; expect(j.decisao.preparar('folga')).toBe(true); expect(j.elenco(g)[0].condicao).toBeGreaterThan(85); expect(j.decisao.preparar('fechado')).toBe(false); expect(PREPAROS.length).toBe(3); expect(LIVRES.length).toBe(3);
  });
});

describe('físico', () => {
  it('quem tem pouco fôlego recupera mais devagar, e ninguém volta inteiro em três dias', () => {
    const j = novo(), a = j.elenco(j.estado.gestor.clubeId!)[0], de = (r: number) => { const x = structuredClone(a); x.atr.resistencia = r; x.condicao = 68; x.lesaoDias = 0; for (let i = 0; i < 3; i++) recuperarDia(x); return x.condicao; }; expect(de(85)).toBeGreaterThan(de(45) + 4); expect(de(70)).toBeLessThan(95); expect(de(45)).toBeGreaterThan(76);
  });
  it('lesões: de 3 dias a 2 semanas é o comum, 5 meses é o máximo e quase nunca', () => {
    for (const l of [lesoes.desgaste.tipos, lesoes.noLance]) { const t = l.reduce((s, x) => s + x.peso, 0), parte = (f: (x: (typeof l)[number]) => boolean) => l.filter(f).reduce((s, x) => s + x.peso, 0) / t; expect(parte((x) => x.max <= 21)).toBeGreaterThan(0.75); expect(parte((x) => x.min >= 60)).toBeLessThan(0.03); expect(parte((x) => x.min >= 100)).toBeLessThan(0.006); for (const x of l) expect(x.max).toBeLessThanOrEqual(lesoes.maximo); }
  });
});

describe('partida', () => {
  it('as nove formações têm onze vagas e um goleiro', () => { expect(LISTA_FORMACOES.length).toBe(9); for (const f of LISTA_FORMACOES) { expect(FORMACOES[f].length).toBe(11); expect(FORMACOES[f].filter((v) => v.pos === 'GOL').length).toBe(1); } });
  it('quem perde por um vai com tudo no fim, mais ainda quando o jogo vale', () => {
    const j = novo(), [a, b] = j.ligas()[0].clubes, chutes = (vale: number) => { let perde = 0, min = 0; for (let s = 1; s <= 60; s++) { const m = new Motor({ mandante: j.entradaTime(a), visitante: j.entradaTime(b), semente: s, registrarEventos: true, vale }); m.comecar(); while (m.passo()); const pl = [0, 0]; let ant = 0; for (const e of m.listaEventos) { const t = (e.min - 1) * 60 + e.seg, l = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado; if (Math.abs(pl[0] - pl[1]) === 1 && ant >= 5000) min += Math.max(0, t - ant) / 60; ant = Math.max(ant, t); if (['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo)) { if (t >= 5000 && pl[l] - pl[1 - l] === -1) perde++; if (e.tipo === 'gol') pl[l]++; } } } return (perde / min) * 90; };
    expect(chutes(1)).toBeGreaterThan(13);
  });
  it('dinheiro enorme aparece escrito, sem notação de cientista', () => { expect(dinheiro(1.0944e44)).toBe('R$ 999 tri+'); expect(dinheiro(2.5e12)).toBe('R$ 2,5 tri'); expect(dinheiro(12e9)).toBe('R$ 12 bi'); expect(dinheiro(7_400_000)).toBe('R$ 7,4 mi'); });
});
