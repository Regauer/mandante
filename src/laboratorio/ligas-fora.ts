/** Uma temporada das ligas de fora pelo simulador rápido: pontos do campeão, desvio, gols e assistências. Uso: npx tsx src/laboratorio/ligas-fora.ts [repetições] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { simularRapido } from '../nucleo/motor-partidas/rapido';
import { escalar } from '../nucleo/tatica/escalacao';
import { lerPacote } from './pacote';
const R = Number(process.argv[2] ?? 6), j = Jogo.novo(lerPacote(), 5, 'L', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]);
for (const id of ['eng-1', 'esp-1', 'ita-1', 'ger-1', 'fra-1', 'por-1', 'arg-1']) {
  const c = j.estado.competicoes[id], T = c.clubes.map((x) => { const t = j.clube(x).tatica, e = escalar(j.elenco(x).map((q) => ({ ...q, condicao: 97 })), t); return { clubeId: x, tatica: t, titulares: e.titulares, banco: e.banco }; }); let camp = 0, ult = 0, dp = 0, gols = 0, jogos = 0, art = 0, gar = 0, tres = 0;
  for (let r = 0; r < R; r++) { const pts = T.map(() => 0), g = new Map<string, number>(), a = new Map<string, number>(); T.forEach((m, x) => T.forEach((v, y) => { if (x === y) return; const s = simularRapido(m, v, r * 100003 + x * 101 + y); jogos++; gols += s.placar[0] + s.placar[1]; if (Math.abs(s.placar[0] - s.placar[1]) >= 3) tres++; pts[x] += s.placar[0] > s.placar[1] ? 3 : s.placar[0] === s.placar[1] ? 1 : 0; pts[y] += s.placar[1] > s.placar[0] ? 3 : s.placar[0] === s.placar[1] ? 1 : 0; for (const q of s.gols) { g.set(q.jogadorId, (g.get(q.jogadorId) ?? 0) + 1); if (q.assistenciaId) a.set(q.assistenciaId, (a.get(q.assistenciaId) ?? 0) + 1); } })); const o = [...pts].sort((p, q) => q - p), md = o.reduce((p, q) => p + q, 0) / o.length; camp += o[0]; ult += o.at(-1)!; dp += Math.sqrt(o.reduce((p, q) => p + (q - md) ** 2, 0) / o.length); art += Math.max(...g.values()); gar += Math.max(...a.values()); }
  const f = (v: number, d = 0) => (v / R).toFixed(d); console.log(c.nomeCurto.padEnd(20), 'campeão', f(camp), 'último', f(ult), 'desvio', f(dp, 1), 'gols', (gols / jogos).toFixed(2), '3+', Math.round(tres / jogos * 100) + '%', 'artilheiro', f(art), 'garçom', f(gar));
}
