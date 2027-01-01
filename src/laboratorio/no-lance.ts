/** O que muda NO LANCE quando um lado tem um atributo 20 pontos maior (ou um estilo de jogo a mais) e o outro não. Mesmo time contra ele mesmo, campo neutro. Lista só as diferenças que passam da margem de erro.
 *  Uso: npx tsx src/laboratorio/no-lance.ts [jogos] [parte/partes] [todos | estilos | atributos | lista,separada] [rigor da prova] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import { ATR_GOLEIRO, ATR_JOGO, type EventoPartida, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';
const N = Number(process.argv[2] ?? 800), [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number), q = process.argv[4] ?? 'todos', EST = Object.keys(CARACTERISTICAS);
const lista = (q === 'estilos' ? EST : q === 'atributos' ? [...ATR_JOGO] : q === 'todos' ? [...ATR_JOGO, ...EST] : q.split(',')).filter((_, i) => i % partes === parte - 1);
const j = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), clubes = j.ligas().find((c) => c.id === 'nac-a')!.clubes.slice(4, 14), GK = new Set<string>(ATR_GOLEIRO);
const E = clubes.map((id) => { const tatica = { ...j.clube(id).tatica, capitao: null, cobradores: undefined }, v = vagasDaTatica(tatica); return { tatica, titulares: escalar(j.elenco(id).map((x) => ({ ...x, condicao: 100, moral: 70, lesaoDias: 0, caracteristicas: [] })), tatica).titulares, pos: v.map((x) => x.pos) }; });
const cabe = (a: string, p: Posicao) => (a in CARACTERISTICAS ? (CARACTERISTICAS[a as Caracteristica].posicoes as readonly Posicao[]).includes(p) : GK.has(a) === (p === 'GOL'));
const dar = (x: Jogador, a: string): Jogador => (a in CARACTERISTICAS ? { ...x, caracteristicas: [a as Caracteristica] } : { ...x, atr: { ...x.atr, [a]: Math.min(99, x.atr[a as 'passe'] + 20) } });
const CHUTE = new Set(['gol', 'defesa', 'trave', 'fora', 'bloqueio']);
type M = Record<string, number>;
/** Conta o que o time do lado `s` fez; `sao` marca quem tem o atributo ou estilo. */
function conta(ev: EventoPartida[], s: 0 | 1, sao: Set<string>, parts: { jogadorId: string; condicaoFinal: number }[], gols: { jogadorId: string; assistenciaId: string | null; tipo: string }[], id: (x: string) => string): M {
  const m: M = {}, mais = (k: string, v = 1) => { m[k] = (m[k] ?? 0) + v; }; for (const k of ['chutes de fora', 'gols de fora', 'chutes na área', 'gols na área', 'dribles', 'conduções', 'cruzamentos', 'cruzamentos certos', 'cruzamentos certos do rival', 'gols de cabeça', 'gols sofridos de cabeça', 'passes certos', 'passes errados', 'passes longos certos', 'passes para a frente', 'desarmes', 'cortes de passe', 'faltas feitas', 'faltas sofridas', 'gols de falta', 'chances de escanteio e falta', 'pênaltis perdidos', 'pênaltis que o rival perdeu', 'recebe a bola', 'gols', 'assistências', 'gols sofridos', 'passes do goleiro errados', 'bola perdida', 'bolas roubadas na frente', 'recebe nas costas da defesa']) m[k] = 0;
  ev.forEach((e, i) => {
    const eu = !!e.jogadorId && sao.has(e.jogadorId), x = e.lado === 0 ? e.x : 11 - e.x, prox = ev[i + 1], dono = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? e.outroId : e.jogadorId;
    if (CHUTE.has(e.tipo)) { const la = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado, d = la === 0 ? 11 - e.x : e.x; if (e.penalti) { if (e.tipo !== 'gol') mais(la === s ? 'pênaltis perdidos' : 'pênaltis que o rival perdeu'); return; } if (dono && sao.has(dono) && la === s) { const z = d >= 2 ? 'de fora' : 'na área'; mais('chutes ' + z); if (e.tipo === 'gol') mais('gols ' + z); } return; }
    if (e.tipo === 'cruzamento') { const certo = !!prox && CHUTE.has(prox.tipo); if (certo && e.lado === s && ['escanteio', 'falta'].includes(ev[i - 1]?.tipo ?? '')) mais('chances de escanteio e falta'); if (e.lado === s) { if (eu) { mais('cruzamentos'); if (certo) mais('cruzamentos certos'); } } else if (certo) mais('cruzamentos certos do rival'); return; }
    if (eu && e.tipo === 'desarme' && x >= 6) mais('bolas roubadas na frente'); if (e.tipo === 'passeErrado' && e.lado !== s && e.outroId && sao.has(e.outroId) && x <= 5) mais('bolas roubadas na frente');
    if (e.lado !== s) { if (e.tipo === 'passeErrado' && e.outroId && sao.has(e.outroId)) mais('cortes de passe'); if (e.tipo === 'falta' && e.outroId && sao.has(e.outroId)) mais('faltas sofridas'); if (e.tipo === 'desarme' && e.outroId && sao.has(e.outroId)) mais('bola perdida'); return; }
    if (e.tipo === 'passe') { const ant = ev[i - 1], x0 = ant && ant.lado === e.lado ? (e.lado === 0 ? ant.x : 11 - ant.x) : x; if (eu) { mais('passes certos'); if (x - x0 >= 3) mais('passes longos certos'); if (x > x0) mais('passes para a frente'); } if (e.outroId && sao.has(e.outroId)) { mais('recebe a bola'); if (x - x0 >= 3 && x >= 9) mais('recebe nas costas da defesa'); } }
    if (eu && e.tipo === 'passeErrado') { mais('passes errados'); if (id(e.jogadorId!) === 'GOL') mais('passes do goleiro errados'); }
    if (eu && e.tipo === 'drible') mais('dribles'); if (eu && e.tipo === 'conducao') mais('conduções'); if (eu && e.tipo === 'desarme') mais('desarmes'); if (eu && e.tipo === 'falta') mais('faltas feitas');
  });
  for (const g of gols) { const nosso = g.jogadorId.endsWith(s === 0 ? 'a' : 'b'); if (nosso) { if (sao.has(g.jogadorId)) mais('gols'); if (g.assistenciaId && sao.has(g.assistenciaId)) mais('assistências'); if (g.tipo === 'cabeca') mais('gols de cabeça'); if (g.tipo === 'falta') mais('gols de falta'); } else { mais('gols sofridos'); if (g.tipo === 'cabeca') mais('gols sofridos de cabeça'); } }
  const f = parts.filter((p) => sao.has(p.jogadorId)); m['fôlego no fim'] = f.reduce((a, p) => a + p.condicaoFinal, 0) / Math.max(1, f.length); return m;
}
let mudos = 0;
for (const a of lista) {
  const dif: Record<string, number[]> = {}, base: Record<string, number> = {};
  for (let i = 0; i < N; i++) {
    const e = E[(i >> 1) % E.length], casa = i % 2 === 0, pos = new Map<string, Posicao>(), quem = [new Set<string>(), new Set<string>()];
    const time = (com: boolean, s: 'a' | 'b') => ({ clubeId: s, tatica: e.tatica, banco: [], titulares: e.titulares.map((t) => { const p = e.pos[t.vaga], ok = cabe(a, p); pos.set(t.jogador.id + s, p); if (ok) quem[s === 'a' ? 0 : 1].add(t.jogador.id + s); return { ...t, jogador: { ...(com && ok ? dar(t.jogador, a) : t.jogador), id: t.jogador.id + s } }; }) });
    const r = simularPartida({ mandante: time(casa, 'a'), visitante: time(!casa, 'b'), semente: 9000 + (i >> 1), registrarEventos: true, neutro: true } as Parameters<typeof simularPartida>[0]), s = (casa ? 0 : 1) as 0 | 1, id = (x: string) => pos.get(x)!;
    const A = conta(r.eventos, s, quem[s], r.participacoes, r.gols, id); A['arrancadas nas costas'] = r.estat[s].nasCostas ?? 0; const B = conta(r.eventos, (1 - s) as 0 | 1, quem[1 - s], r.participacoes, r.gols, id);
    B['arrancadas nas costas'] = r.estat[1 - s].nasCostas ?? 0;
    for (const k in A) { (dif[k] ??= []).push(A[k] - B[k]); base[k] = (base[k] ?? 0) + B[k] / N; }
  }
  const l = Object.entries(dif).map(([k, v]) => { const m = v.reduce((x, y) => x + y, 0) / v.length, sd = Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length / v.length) || 1e9; return { k, m, z: m / sd, b: base[k] }; }).filter((x) => Math.abs(x.z) > Number(process.argv[5] ?? 3.2)).sort((x, y) => Math.abs(y.z) - Math.abs(x.z)).slice(0, 6);
  if (!l.length) mudos++; console.log(a.padEnd(19), l.length ? l.map((x) => `${x.k} ${x.b.toFixed(x.b < 3 ? 2 : 1)}→${(x.b + x.m).toFixed(x.b < 3 ? 2 : 1)}`).join('; ') : 'SEM EFEITO COMPROVADO');
}
if (mudos) console.log(`(${mudos} sem efeito comprovado em ${N} jogos)`);
