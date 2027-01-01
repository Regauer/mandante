/** O jeito de jogar dos rivais muda a partida sem desequilibrar? O mesmo jogo, com o plano que cada time leva a campo, com e sem a organização (saída, virada, lado, chegada). Uso: npx tsx src/laboratorio/jeitos.ts <selecoes|nac-a|nac-b> [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { lerPacote } from './pacote';
const soEles = process.env.EU === '1'; const quais = process.argv[2] ?? 'selecoes', N = Number(process.argv[3] ?? 400), j = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2]);
const visto = quais === 'selecoes' ? j.selecoes.vistaNeutra() : j, l = quais === 'selecoes' ? j.selecoes.ranking().slice(0, 48).map((t) => t.id) : [...j.ligas().find((c) => c.id === quais)!.clubes].sort((a, b) => j.clube(b).reputacao - j.clube(a).reputacao), M = l.length;
const T: Record<string, { n: number; gols: number; fav: number; emp: number; posse: number[]; passes: number[]; chutes: number[] }> = {}, estilos: Record<string, number> = {};
for (const com of [false, true]) {
  const r: (typeof T)[string] = { n: 0, gols: 0, fav: 0, emp: 0, posse: [], passes: [], chutes: [] }; T[com ? 'com organização' : 'sem organização'] = r;
  for (let i = 0; i < N; i++) {
    const a = i % (M / 2), b = M / 2 + ((i * 7 + Math.floor(i / 5)) % (M / 2)), par = i % 2 ? [l[b], l[a]] : [l[a], l[b]], ent = par.map((id, k) => { const p = visto.tecnico.avulso(id, par[1 - k], `lab${i}`), t = { ...p.tatica }; if (!com || (soEles && k === (i % 2 ? 1 : 0))) delete t.plano; else { const e = t.estilo ?? 'equilibrado'; estilos[e] = (estilos[e] ?? 0) + 1; } return { clubeId: id, tatica: t, titulares: p.titulares, banco: p.banco }; });
    const x = simularPartida({ partidaId: `j${i}`, semente: i * 31 + 7, mandante: ent[0], visitante: ent[1], neutro: true } as unknown as Parameters<typeof simularPartida>[0]), [g0, g1] = x.placar, s = (i % 2 ? -1 : 1) * (g0 - g1);
    r.n++; r.gols += g0 + g1; if (s > 0) r.fav++; if (!s) r.emp++; const e = x.estat as unknown as Record<string, number>[]; for (const q of e) { r.posse.push(q.posse); r.passes.push(q.passes); r.chutes.push(q.finalizacoes); }
  }
}
const q = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.floor(v.length * p)];
for (const [k, r] of Object.entries(T)) console.log(quais.padEnd(9), k.padEnd(16), `favorito ${((r.fav / r.n) * 100).toFixed(1)}% empate ${((r.emp / r.n) * 100).toFixed(1)}% gols ${(r.gols / r.n).toFixed(2)}`, ...(['posse', 'passes', 'chutes'] as const).map((c) => `| ${c} de ${q(r[c], 0.1)} a ${q(r[c], 0.9)}`));
console.log('estilos em campo', JSON.stringify(estilos));
