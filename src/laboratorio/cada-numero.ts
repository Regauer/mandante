/** Cada número da ficha muda o jogo? O mesmo time contra ele mesmo, em campo neutro: um lado ganha 20 pontos em UM atributo (em todos os titulares que o têm) e o resto fica igual. Mostra gols e gols esperados a mais por jogo, com a margem de erro.
 *  Uso: npx tsx src/laboratorio/cada-numero.ts [jogos] [parte/partes] [lista,de,atributos] [pontos] [quanto vale o jogo, 0 a 1] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { ATR_GOLEIRO, ATR_JOGO, ATR_OCULTOS, ATR_PERSONALIDADE, type Jogador } from '../nucleo/entidades/tipos';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { lerPacote } from './pacote';
const N = Number(process.argv[2] ?? 1200), [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number), so = process.argv[4] && process.argv[4] !== 'todos' ? process.argv[4].split(',') : null, PTS = Number(process.argv[5] ?? 20);
const j = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), clubes = j.ligas().find((c) => c.id === 'nac-a')!.clubes.slice(4, 14), GK = new Set<string>(ATR_GOLEIRO);
const E = clubes.map((id) => { const tatica = { ...j.clube(id).tatica, capitao: null }; return { tatica, titulares: escalar(j.elenco(id).map((x) => ({ ...x, condicao: 100, moral: 70, lesaoDias: 0 })), tatica).titulares }; });
const muda = (x: Jogador, a: string): Jogador => { const mais = (o: object) => ({ ...o, [a]: Math.max(1, Math.min(99, (o as Record<string, number>)[a] + PTS)) }) as never; return (ATR_JOGO as readonly string[]).includes(a) ? (GK.has(a) !== (x.posicao === 'GOL') && GK.has(a) ? x : { ...x, atr: mais(x.atr) }) : a in x.pers ? { ...x, pers: mais(x.pers) } : { ...x, ocultos: mais(x.ocultos) }; };
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length, erro = (l: number[]) => { const m = media(l); return Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / l.length / l.length); };
const lista = (so ?? ['nada', ...ATR_JOGO, ...ATR_PERSONALIDADE, ...ATR_OCULTOS]).filter((_, i) => i % partes === parte - 1);
for (const a of lista) {
  const g: number[] = [], x: number[] = [], f: number[] = [], p: number[] = [];
  for (let i = 0; i < N; i++) {
    const e = E[(i >> 1) % E.length], casa = i % 2 === 0, time = (com: boolean, s: string) => ({ clubeId: s, tatica: e.tatica, banco: [], titulares: e.titulares.map((t) => { const q = com && a !== 'nada' ? muda(t.jogador, a) : t.jogador; return { ...t, jogador: { ...q, id: q.id + s } }; }) });
    const r = simularPartida({ mandante: time(casa, 'a'), visitante: time(!casa, 'b'), semente: 5000 + (i >> 1), registrarEventos: false, neutro: true, vale: Number(process.argv[6] ?? 0.5), decisivo: process.argv[6] === '1' } as Parameters<typeof simularPartida>[0]), s = casa ? 0 : 1;
    g.push(r.placar[s] - r.placar[1 - s]); x.push(r.estat[s].xg - r.estat[1 - s].xg); f.push(r.estat[s].faltas - r.estat[1 - s].faltas); p.push(r.estat[s].posse - r.estat[1 - s].posse);
  }
  console.log(a.padEnd(18), 'gols', media(g).toFixed(2).padStart(6), '±' + (2 * erro(g)).toFixed(2), ' xG', media(x).toFixed(2).padStart(6), '±' + (2 * erro(x)).toFixed(2), ' faltas', media(f).toFixed(1).padStart(5), ' posse', media(p).toFixed(1).padStart(5));
}
