/** A dificuldade mudou? Os cinco mais fortes da liga contra os cinco mais fracos, casa e fora: quanto vence o favorito, e gols. Uso: npx tsx src/laboratorio/favorito.ts [jogos] [ligas: nac-a,nac-b,nac-c,D x D,A x C] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { lerPacote } from './pacote';
const N = Number(process.argv[2] ?? 2500), j = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]);
for (const liga of (process.argv[3]?.split(',') ?? ['nac-a', 'nac-b', 'nac-c', 'D x D', 'A x C'])) {
  const L = j.ligas(), D = L.filter((x) => /^nac-d/.test(x.id)).flatMap((x) => x.clubes).slice(0, 20), lista = liga === 'D x D' ? D : liga === 'A x C' ? [...L.find((x) => x.id === 'nac-a')!.clubes.slice(0, 10), ...L.find((x) => x.id === 'nac-c')!.clubes.slice(0, 10)] : L.find((x) => x.id === liga)!.clubes, c = lista.map((id) => ({ id, f: j.forcaElenco(id) })).sort((a, b) => b.f - a.f), T = c.map(({ id }) => { const tatica = { ...j.clube(id).tatica }; return { clubeId: id, tatica, banco: [], titulares: escalar(j.elenco(id).map((x) => ({ ...x, condicao: 100, moral: 70, lesaoDias: 0 })), tatica).titulares }; });
  for (const [nome, a, b] of [['5 mais fortes x 5 mais fracos', 0, 15], ['5 mais fortes x 5 do meio', 0, 7]] as [string, number, number][]) { let v = 0, e = 0, g = 0, s = 0; for (let i = 0; i < N; i++) { const F = T[a + (i % 5)], Z = T[b + (Math.floor(i / 5) % 5)], casa = i % 2 === 0, r = simularPartida({ mandante: casa ? F : Z, visitante: casa ? Z : F, semente: 700 + i, registrarEventos: false } as Parameters<typeof simularPartida>[0]), d = (r.placar[0] - r.placar[1]) * (casa ? 1 : -1); if (d > 0) v++; else if (!d) e++; g += r.placar[0] + r.placar[1]; s += d; }
    console.log(liga, nome.padEnd(32), `vence ${(v / N * 100).toFixed(1)}% empata ${(e / N * 100).toFixed(1)}% saldo ${(s / N).toFixed(2)} gols ${(g / N).toFixed(2)}`); }
}
