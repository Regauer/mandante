/**
 * Laboratório do jogo corrido: passa partidas inteiras sem tela e mede o relógio, quanto se vê de cada lance e como cada tática se move.
 * Uso: npx tsx src/laboratorio/condutor.ts [jogos]
 */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena, CX } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { Tatica } from '../nucleo/entidades/tipos';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const jogos = Number(process.argv[2] ?? 1), modo = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1], j = Jogo.novo(lerPacote(), 5, 'Lab', modo), cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);
const f = (v: number, c = 1) => v.toFixed(c), med = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1), q = (l: number[], p: number) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)] ?? NaN;
type Passe = { d: number; frente: number; lado: boolean; tri: boolean };
type M = { linha: number[]; comp: number[]; largA: number[]; compA: number[]; press: number[]; area: number[]; passeS: number[]; pf: number[]; lat: number[] };
function rodar(n: number, muda: Partial<Tatica>, contra: Partial<Tatica> = {}, corrido = true) {
  const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n), ts = [{ ...taticaPadrao(), ...muda }, { ...taticaPadrao(), ...contra }];
  const cena = new Cena(([0, 1] as const).map((l) => { const vagas = vagasDaTatica(ts[l]); return { clube: v.clube(l), jogadores: v.inicial[l].map((t) => ({ jogador: t.jogador, vaga: vagas[t.vaga], i: t.vaga })), tatica: () => ts[l] }; }));
  const pos: Passe[] = []; let de = null as { x: number; y: number; l: number; tri: boolean } | null, seq = 0; const seqs: number[] = [];
  let fim = false, tela = 0, encenado = 0, saltos = 0, presa = 0, passes = 0, posse0 = 0, trocas = 0, antesPosse = 0, gols = 0, chutes = 0, dono: unknown = null, desde = 0; const ritmo: number[] = [], atraso: number[] = [], m: M = { linha: [], comp: [], largA: [], compA: [], press: [], area: [], passeS: [], pf: [], lat: [] };
  const c = new Condutor(v, cena, { corrido: () => corrido, pulo() {}, penalti() { v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); }, momento: (e) => ['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.05, registrar: (e, mudo) => { if (e.tipo === 'fim') fim = true; if (!mudo && e.tipo === 'gol') gols++; if (!mudo && ['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo)) chutes++; } });
  cena.aoSom = (s) => { if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar(); if (s === 'passe') { passes++; const b = cena.bola, perto = cena.agentes.filter((a) => a.lado === cena.posse && a !== cena.dono && Math.hypot(a.x - b.x, a.y - b.y) < 14).map((a) => Math.atan2(a.y - b.y, a.x - b.x)); de = { x: b.x, y: b.y, l: cena.posse, tri: perto.some((p) => perto.some((q) => { let g = Math.abs(p - q); if (g > Math.PI) g = 2 * Math.PI - g; return g > 0.7 && g < 2.6; })) }; } };
  const DT = 1 / 30; let k = 0;
  while (!fim && tela < 1500) {
    const r0 = c.relogio, bx = cena.bola.x, by = cena.bola.y; cena.passo(DT); c.passo(DT); tela += DT; k++; if (cena.ocupada) encenado += DT; if (cena.posse === 0) posse0 += DT; if (cena.posse !== antesPosse) { trocas++; antesPosse = cena.posse; }
    if (c.relogio >= r0) ritmo.push((c.relogio - r0) / DT); atraso.push(c.atraso);
    if (Math.hypot(cena.bola.x - bx, cena.bola.y - by) > 36 * DT && cena.corte < 0.9) saltos++;
    presa = Math.max(presa, dono === cena.dono && cena.dono ? (desde += DT) : (desde = 0)); dono = cena.dono;
    if (de && cena.dono) { if (cena.dono.lado === 0 && de.l === 0) { seq++; const b = cena.bola; pos.push({ d: Math.hypot(b.x - de.x, b.y - de.y), frente: b.x - de.x, lado: Math.abs(b.y - 34) > 19, tri: de.tri }); } else if (seq) { seqs.push(seq); seq = 0; } de = null; }
    if (k % 6 || cena.ocupada) continue;
    const meus = cena.agentes.filter((a) => a.lado === 0 && a.i > 0), xs = meus.map((a) => a.x).sort((a, b) => a - b), ys = meus.map((a) => a.y), b = cena.bola;
    if (cena.posse === 1) { if (b.x > 35 && b.x < 80) { m.linha.push(xs[1]); m.comp.push(xs[8] - xs[1]); } if (b.x > 60) m.press.push(Math.min(...meus.map((a) => Math.hypot(a.x - b.x, a.y - b.y)))); }
    else { m.largA.push(Math.max(...ys) - Math.min(...ys)); if (b.x > 78) m.area.push(meus.filter((a) => a.x > CX - 16.5 && Math.abs(a.y - 34) < 20).length); if (b.x > 45) m.lat.push(Math.max(...meus.filter((a) => a.vaga.pos === 'LD' || a.vaga.pos === 'LE').map((a) => a.x - xs[1]))); }
  }
  return { tela, encenado, saltos, presa, passes, posse0: posse0 / tela, trocas, gols, chutes, ritmo, atraso, m, pos, seqs, placar: [0, 1].map((l) => v.eventos.filter((e) => e.tipo === "gol" && e.lado === l).length) };
}
const so = process.argv[3]; // 'modos' mede só os modos de jogo
if (so !== 'modos') for (const corrido of [true, false]) for (let n = 0; n < jogos; n++) { const r = rodar(n, {}, {}, corrido); console.log(corrido ? 'corrido ' : 'momentos', `tela em 1x: ${f(r.tela / 60)} min · relógio p5 ${f(q(r.ritmo, 0.05))} mediana ${f(q(r.ritmo, 0.5))} p95 ${f(q(r.ritmo, 0.95))} s/s · em marcha lenta ${f((r.ritmo.filter((x) => x < 9).length / r.ritmo.length) * 100)}% · atraso p95 ${f(q(r.atraso, 0.95), 0)} s · encenado ${f((r.encenado / r.tela) * 100, 0)}% · saltos ${r.saltos} · bola presa máx ${f(r.presa)} s · passes ${r.passes} · trocas de posse ${r.trocas} · chutes vistos ${r.chutes} · gols vistos ${r.gols} de ${r.placar.join('x')}`); }
const casos: [string, Partial<Tatica>][] = [['padrão 4-4-2', {}], ['linha alta', { linha: 'alta' }], ['linha baixa', { linha: 'baixa' }], ['pressão alta', { pressao: 'alta' }], ['pressão baixa', { pressao: 'baixa' }], ['ofensiva', { mentalidade: 'ofensiva' }], ['defensiva', { mentalidade: 'defensiva' }], ['ritmo rápido', { ritmo: 'rapido' }], ['ritmo lento', { ritmo: 'lento' }], ['4-3-3', { formacao: '4-3-3' }], ['4-2-3-1', { formacao: '4-2-3-1' }], ['3-5-2', { formacao: '3-5-2' }], ['4-1-4-1', { formacao: '4-1-4-1' }]];
console.log('tática'.padEnd(15), 'última linha', 'bloco', 'marcador da bola', 'largura c/ bola', 'na área', 'lateral à frente', 'passes/min');
if (so !== 'modos') for (const [nome, t] of casos) { const r = rodar(1, t); console.log(nome.padEnd(15), [med(r.m.linha), med(r.m.comp), med(r.m.press), med(r.m.largA), med(r.m.area), med(r.m.lat), r.passes / (r.tela / 60)].map((x) => f(x).padStart(10)).join(' ')); }
console.log('modo de jogo'.padEnd(15), 'metros/passe', 'longos %', 'à frente %', 'pelos lados %', 'com triângulo %', 'passes seguidos');
for (const estilo of ['equilibrado', 'posse', 'pontas', 'direto', 'contra'] as const) { const r = [1, 2, 3, 4].map((n) => rodar(n, { estilo })), p = r.flatMap((x) => x.pos), pc = (g: (x: Passe) => boolean) => (p.filter(g).length / p.length) * 100; console.log(estilo.padEnd(15), [med(p.map((x) => x.d)), pc((x) => x.d > 25), pc((x) => x.frente > 3), pc((x) => x.lado), pc((x) => x.tri), med(r.flatMap((x) => x.seqs))].map((x) => f(x).padStart(12)).join(' ')); }
