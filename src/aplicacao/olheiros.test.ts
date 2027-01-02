import { beforeEach, describe, expect, it } from 'vitest';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { necessidades } from '../nucleo/mercado/olheiro';
import { Jogo } from './jogo';

const modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!;
const novo = (semente = 5) => { const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, semente, 'Teste', modo); j.escolherClube(Object.values(j.estado.clubes).sort((a, b) => b.reputacao - a.reputacao)[5].id); return j; };
let jogo: Jogo;
beforeEach(() => { jogo = novo(); });

describe('olheiros', () => {
  it('"Reserva para a posição" traz quem é da posição, está abaixo do titular e aceita o banco', () => {
    const O = jogo.olheiros, o = O.lista()[0]; for (const v of O.reservas().slice(0, 4)) {
      O.definirMissao(o.id, v.posicao, 'reserva'); expect(o.achados).toHaveLength(0); o.proximo = jogo.estado.dia; O.diario();
      for (const a of o.achados) { const x = jogo.estado.jogadores[a.jogadorId]; expect(x.posicao).toBe(v.posicao); expect(jogo.overallVisto(x, v.posicao)).toBeLessThan(v.titular); expect(jogo.mercado.dificuldade(x, 'reserva').id).toBeLessThanOrEqual(3); expect(a.motivo).toContain('aceita o banco'); }
    }
  });
  it('o clube já vem com um olheiro que procura o que o elenco precisa', () => {
    expect(jogo.olheiros.lista()).toHaveLength(1);
    const achados = jogo.olheiros.achados(), precisa = jogo.olheiros.necessidades().slice(0, 3).map((n) => n.posicao);
    expect(achados.length).toBeGreaterThan(0); expect(achados.length).toBeLessThanOrEqual(12);
    for (const x of achados) { expect(precisa).toContain(x.a.posicao); expect(x.j.clubeId).not.toBe(jogo.estado.gestor.clubeId); }
  });
  it('não diz que falta alguém numa posição que tem dono', () => {
    const meu = jogo.elenco(jogo.estado.gestor.clubeId!), pontas = meu.filter((j) => j.posicao === 'PD' || j.posicao === 'PE');
    for (const j of pontas) { j.posicao = 'PD'; j.secundarias = {}; }
    if (!pontas.length) { const j = meu.find((x) => x.posicao === 'ATA')!; j.posicao = 'PD'; j.secundarias = {}; }
    const n = necessidades(meu, ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'], (j) => jogo.idade(j));
    expect(n.find((x) => x.posicao === 'PD')?.motivo).not.toBe('vazio');
    for (const x of n) if (x.motivo === 'vazio') expect(meu.some((j) => j.posicao === x.posicao)).toBe(false);
  });
  it('mesma semente, mesmos achados', () => { expect(novo().olheiros.achados().map((x) => x.j.id)).toEqual(jogo.olheiros.achados().map((x) => x.j.id)); });
  it('sem olheiro não há achados, nem depois de semanas', () => {
    jogo.olheiros.dispensar(jogo.olheiros.lista()[0].id);
    for (let i = 0; i < 12; i++) jogo.olheiros.diario();
    expect(jogo.olheiros.achados()).toHaveLength(0); expect(jogo.olheiros.custoMensal()).toBe(0);
  });
  it('a missão nova troca a lista e respeita posição e idade', () => {
    const o = jogo.olheiros.lista()[0]; jogo.olheiros.definirMissao(o.id, 'ATA', 'promessa'); expect(o.achados).toHaveLength(0);
    jogo.estado.dia = o.proximo; jogo.olheiros.diario();
    for (const x of jogo.olheiros.achados()) { expect(x.a.posicao).toBe('ATA'); expect(jogo.idade(x.j)).toBeLessThanOrEqual(23); }
  });
  it('joias: olheiro de elite acha tetos mais altos e mais longe do que o iniciante, sempre ao alcance do clube', () => {
    const busca = (nivel: number) => { const g = novo(), o = g.olheiros.lista()[0]; o.nivel = nivel; g.olheiros.definirMissao(o.id, 'auto', 'promessa'); for (let i = 0; i < 6; i++) { g.estado.dia = o.proximo; g.olheiros.diario(); } return { g, l: g.olheiros.achados().map((x) => x.j) }; };
    const fraco = busca(1), forte = busca(5), media = (l: { ocultos: { potencial: number } }[]) => l.reduce((s, j) => s + j.ocultos.potencial, 0) / Math.max(1, l.length);
    expect(forte.l.length).toBeGreaterThan(5); expect(forte.l.length).toBeGreaterThan(fraco.l.length); const topo = (l: typeof fraco.l) => [...l].sort((a, b) => b.ocultos.potencial - a.ocultos.potencial).slice(0, Math.max(3, fraco.l.length)); if (fraco.l.length) expect(media(topo(forte.l))).toBeGreaterThan(media(topo(fraco.l))); // o melhor de cada um
    for (const { g, l } of [fraco, forte]) for (const j of l) { expect(g.idade(j)).toBeLessThanOrEqual(23); expect(g.mercado.dificuldade(j).id).toBeLessThanOrEqual(4); }
    for (const j of fraco.l) if (j.clubeId) expect(fraco.g.estado.competicoes[fraco.g.clube(j.clubeId).divisaoId].pais ?? 'BRA').toBe('BRA');
  });
  it('contrata até o limite, e quem foi descartado não volta', () => {
    const n = jogo.olheiros.candidatos()[0].nivel; expect(jogo.olheiros.contratar(n).ok).toBe(true); expect(jogo.olheiros.contratar(n).ok).toBe(true); expect(jogo.olheiros.contratar(n).ok).toBe(false);
    const alvo = jogo.olheiros.achados()[0].j.id, dono = jogo.olheiros.achados()[0].o; jogo.olheiros.descartar(alvo);
    jogo.estado.dia = dono.proximo; jogo.olheiros.diario(); expect(dono.achados.some((a) => a.jogadorId === alvo)).toBe(false);
  });
  it('no mundo inventado todo nível de olheiro mostra bem mais gente, erra menos e já traz joias junto', () => {
    const achados = (desconhecido: boolean, nivel: number) => { const g = Jogo.novo({ ...(pacoteJson as unknown as PacoteUniverso), desconhecido }, 5, 'Teste', modo); g.escolherClube(Object.values(g.estado.clubes).sort((a, b) => b.reputacao - a.reputacao)[5].id); const o = g.olheiros.lista()[0]; o.nivel = nivel; o.achados = []; for (let i = 0; i < 3; i++) { g.estado.dia = o.proximo; g.olheiros.diario(); } return { l: g.olheiros.achados(), n: g.olheiros.nivel(o) }; };
    for (const nivel of [1, 3, 5]) { const real = achados(false, nivel), inventado = achados(true, nivel); expect(inventado.l.length).toBeGreaterThan(real.l.length * 1.6); expect(inventado.n.erro).toBeLessThan(real.n.erro); expect(inventado.n.faro).toBeGreaterThanOrEqual(real.n.faro); }
    expect(achados(true, 5).n.erro).toBeLessThan(achados(true, 1).n.erro); expect(achados(true, 5).l.some((x) => x.a.motivo.startsWith('Joias'))).toBe(true);
  });
});

it('todo mês com jogos tem três desafios comuns, um médio e um difícil, com prêmios crescentes', () => {
  jogo.estado.dia = jogo.partidasDoClube(jogo.estado.gestor.clubeId!).filter((p) => !p.jogada)[2].dia - 12; jogo.vivencia.criarDesafios();
  const ds = jogo.estado.desafios!, de = (n: string) => ds.filter((d) => d.nivel === n), comuns = de('comum'), [medio] = de('medio'), [dificil] = de('dificil');
  expect(ds).toHaveLength(5); expect(comuns).toHaveLength(3);
  expect(medio.premio).toBeGreaterThan(Math.max(...comuns.map((d) => d.premio))); expect(dificil.premio).toBeGreaterThan(medio.premio * 1.4);
  expect(new Set(ds.map((d) => d.id)).size).toBe(ds.length); for (const d of ds) expect(jogo.vivencia.textoDesafio(d)).not.toMatch(/\{n\}|^$/);
});
