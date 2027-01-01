/**
 * O que acontece na frente do gol: chutes por jogo, gols por tipo de final e de onde se chuta.
 * Uso: npx tsx src/laboratorio/frente-do-gol.ts [jogos] [parametro=valor ...] (parâmetros do motor ou `entrada.passe=0.3` de dados/frente-do-gol.json)
 */
import fs from 'node:fs';
import FRENTE from '../../dados/frente-do-gol.json';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Motor } from '../nucleo/motor-partidas/motor';
import { PARAMETROS_MOTOR } from '../nucleo/motor-partidas/parametros';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 400), Q = PARAMETROS_MOTOR as unknown as Record<string, unknown>;
for (const s of process.argv.slice(3)) { const [k, v] = s.split('='), c = k.split('.'); if (k === 'perto') { (Q.tabelaXg as number[][])[0] = (Q.tabelaXg as number[][])[0].map((x) => x * Number(v)); continue; } let o = (c[0] in Q ? Q : FRENTE) as Record<string, unknown>; for (const x of c.slice(0, -1)) o = o[x] as Record<string, unknown>; o[c.at(-1)!] = Number(v); }
const j = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 66), C: Record<string, number> = {}, soma = (k: string, n = 1) => { C[k] = (C[k] ?? 0) + n; };
let jogos = 0;
for (let n = 0; n < N; n++) {
  const a = cs[(n * 3 + 1) % cs.length], b = cs[(n * 7 + 4) % cs.length]; if (a === b) continue; jogos++;
  const v = criarAmistoso(j, a.id, b.id, null, n), r = new Motor({ mandante: v.entradas[0], visitante: v.entradas[1], semente: n * 77 + 3, registrarEventos: true }).rodar();
  soma('gols', r.placar[0] + r.placar[1]); soma(r.placar[0] > r.placar[1] ? 'mandante vence' : r.placar[0] < r.placar[1] ? 'visitante vence' : 'empate'); if (Math.abs(r.placar[0] - r.placar[1]) >= 5) soma('diferença de 5 ou mais'); soma('acerto de passe %', ((r.estat[0].passesCertos + r.estat[1].passesCertos) / (r.estat[0].passes + r.estat[1].passes)) * 100); soma('escanteios', r.estat[0].escanteios + r.estat[1].escanteios); soma('no alvo', r.estat[0].noAlvo + r.estat[1].noAlvo);
  for (const e of r.eventos) {
    if (!['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo) || e.penalti) continue; const lado = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado, d = lado === 0 ? 11 - e.x : e.x;
    soma('chutes'); soma('xG', e.xg ?? 0); soma(`de ${d === 0 ? '0 a 9' : d === 1 ? '9 a 17' : d === 2 ? '17 a 26' : 'mais longe'} m`); soma(`${e.final ?? 'outros'}: chutes`); if (e.tipo === 'gol') { soma(`${e.final ?? 'outros'}: gols`); if (e.outroId) soma('gols com assistência'); }
  }
}
for (const [k, v] of Object.entries(C).sort((a, b) => a[0].localeCompare(b[0]))) console.log(k.padEnd(30), (v / jogos).toFixed(2));
