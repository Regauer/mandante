/** Caminho das joias: quem tem até 25 anos nas Séries B, C e D muda de divisão e de teto? Só o Brasil. Uso: npx tsx src/laboratorio/subida.ts [temporadas] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { lerPacote } from './pacote';

const T = Number(process.argv[2] ?? 2), S = Number(process.argv[3] ?? 5), pacote = lerPacote(); pacote.competicoes = pacote.competicoes.filter((c) => (c.pais ?? 'BRA') === 'BRA');
const jogo = Jogo.novo(pacote, S, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find((m: { id: string }) => m.id === 'equilibrado')), e = jogo.estado;
const serie = (id: string | null) => { const c = id && e.competicoes[e.clubes[id]?.divisaoId]; if (!c) return '-'; return c.id === 'nac-a' ? 'A' : c.id === 'nac-b' ? 'B' : c.id.startsWith('nac-c') ? 'C' : 'D'; };
const ini = new Map(Object.values(e.jogadores).filter((j) => jogo.idade(j) <= 25 && j.clubeId).map((j) => [j.id, { s: serie(j.clubeId), clube: j.clubeId, pot: j.ocultos.potencial, o: overall(j) }]));
const id0 = jogo.ligas().find((c) => c.id === 'nac-a')!.clubes[9], fim = e.temporada + T, t0 = Date.now(); jogo.escolherClube(id0);
while (e.temporada < fim && Date.now() - t0 < 230000) { const p = jogo.continuar(); if (p.tipo === 'jogo') jogo.jogarDia(); else if (p.tipo === 'fechamento') jogo.fechamento.avancar(24, true); if (!e.gestor.clubeId) jogo.escolherClube(id0); }
console.log(`até ${e.temporada}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
for (const s of ['B', 'C', 'D']) {
  const l = [...ini].filter(([, x]) => x.s === s).map(([id, x]) => ({ j: e.jogadores[id], x })).filter((y) => y.j), sobe = l.filter(({ j, x }) => j.clubeId !== x.clube && serie(j.clubeId) < x.s && serie(j.clubeId) !== '-'), teto = l.filter(({ j, x }) => j.ocultos.potencial - x.pot >= 4);
  console.log(`Série ${s}: ${l.length} jovens | contratados por divisão maior ${sobe.length} | teto subiu 4+ em ${teto.length} | maior alta ${Math.max(...l.map(({ j, x }) => j.ocultos.potencial - x.pot)).toFixed(0)}`);
  for (const { j, x } of sobe.sort((a, b) => b.j.ocultos.potencial - a.j.ocultos.potencial).slice(0, 5)) console.log(`   ${j.apelido} ${e.clubes[x.clube!].nomeCurto} → ${e.clubes[j.clubeId!].nomeCurto} (${serie(j.clubeId)}) ${x.o.toFixed(0)}/${x.pot.toFixed(0)} → ${overall(j).toFixed(0)}/${j.ocultos.potencial.toFixed(0)}`);
}
