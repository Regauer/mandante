/** Grande contra pequeno nos estaduais: placar médio e chance de goleada, por diferença de força. Uso: npx tsx src/laboratorio/pequenos.ts [jogos por par] [semente] */
import fs from 'node:fs';
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';
import { derivarSemente } from '../nucleo/aleatoriedade/rng';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { simularRapido } from '../nucleo/motor-partidas/rapido';

const N = Number(process.argv[2] ?? 40), S = Number(process.argv[3] ?? 5), j = Jogo.novo(lerPacote(), S, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find((m: { id: string }) => m.id === 'equilibrado'));
const faixas = new Map<string, { n: number; v: number; e: number; d3: number; d4: number; d6: number; pro: number; contra: number; maior: string; dif: number }>();
for (const comp of Object.values(j.estado.competicoes).filter((c) => c.estadual && ['est-rj', 'est-sp', 'est-mg', 'est-rs'].includes(c.id))) {
  const l = [...comp.clubes].sort((a, b) => j.forcaElenco(b) - j.forcaElenco(a)), fortes = l.slice(0, 4), fracos = l.slice(-5);
  for (const a of fortes) for (const b of fracos) for (const rapido of [false, true]) { const dif = j.forcaElenco(a) - j.forcaElenco(b), k = `${rapido ? 'rápido ' : 'motor  '} força +${dif < 10 ? 'até 10' : dif < 15 ? '10 a 15' : dif < 20 ? '15 a 20' : dif < 25 ? '20 a 25' : '25 ou mais'}`;
    const f = faixas.get(k) ?? faixas.set(k, { n: 0, v: 0, e: 0, d3: 0, d4: 0, d6: 0, pro: 0, contra: 0, maior: '0x0', dif: 0 }).get(k)!;
    for (let i = 0; i < N; i++) { const s = derivarSemente(S, a, b, i), m = structuredClone(j.entradaTime(a)), v = structuredClone(j.entradaTime(b)), [x, y] = (rapido ? simularRapido(m, v, s) : simularPartida({ mandante: m, visitante: v, semente: s, registrarEventos: false })).placar, d = x - y; f.n++; f.dif += dif; f.pro += x; f.contra += y; if (d > 0) f.v++; if (!d) f.e++; if (d >= 3) f.d3++; if (d >= 4) f.d4++; if (d >= 6) f.d6++; const [p, q] = f.maior.split('x').map(Number); if (d > p - q) f.maior = `${x}x${y}`; } }
}
const p = (a: number, n: number) => `${((a / n) * 100).toFixed(0)}%`;
for (const [k, f] of [...faixas].sort()) console.log(k.padEnd(28), `${f.n} jogos | vence ${p(f.v, f.n)}, empata ${p(f.e, f.n)} | ${(f.pro / f.n).toFixed(1)} x ${(f.contra / f.n).toFixed(1)} | 3+ ${p(f.d3, f.n)} | 4+ ${p(f.d4, f.n)} | 6+ ${p(f.d6, f.n)} | maior ${f.maior}`);
