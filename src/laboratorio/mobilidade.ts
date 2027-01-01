/** Quem sobe e quem cai no Brasil em muitos anos: clubes diferentes na Série A, vaivém e pequenos que chegam longe. Uso: npx tsx src/laboratorio/mobilidade.ts [temporadas] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { lerPacote } from './pacote';

const T = Number(process.argv[2] ?? 10), S = Number(process.argv[3] ?? 5), pacote = lerPacote(); pacote.competicoes = pacote.competicoes.filter((c) => (c.pais ?? 'BRA') === 'BRA');
const jogo = Jogo.novo(pacote, S, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find((m: { id: string }) => m.id === 'equilibrado')), e = jogo.estado, serie = (id: string) => { const d = e.clubes[id]?.divisaoId ?? ''; return d === 'nac-a' ? 0 : d === 'nac-b' ? 1 : d.startsWith('nac-c') ? 2 : 3; };
const inicio = new Map(Object.keys(e.clubes).map((id) => [id, serie(id)])), melhor = new Map(inicio), naA = new Map<string, number>(), nome = (id: string) => e.clubes[id].nomeCurto, sobe = new Map<string, number>(), cai = new Map<string, number>(), campeoes: string[] = [], fim = Date.now() + Number(process.argv[4] ?? 95) * 1000;
const meu = jogo.ligas()[0].clubes[9]; jogo.escolherClube(meu);
let anos = 0; for (; anos < T && Date.now() < fim; anos++) {
  const antes = new Map(Object.keys(e.clubes).map((id) => [id, serie(id)])), ano = e.temporada; let k = 0; while (e.temporada === ano && k++ < 800) { const p = jogo.continuar(); if (p.tipo === 'jogo') jogo.jogarDia(); else if (p.tipo === 'fechamento') jogo.fechamento.avancar(24, true); if (!e.gestor.clubeId) jogo.escolherClube(meu); }
  const s = Object.keys(e.clubes).filter((id) => serie(id) < antes.get(id)!), c = Object.keys(e.clubes).filter((id) => serie(id) > antes.get(id)!); for (const id of Object.keys(e.clubes)) { melhor.set(id, Math.min(melhor.get(id)!, serie(id))); if (serie(id) === 0) naA.set(id, (naA.get(id) ?? 0) + 1); }
  for (const id of s) if (serie(id) === 0) sobe.set(id, (sobe.get(id) ?? 0) + 1); for (const id of c) if (antes.get(id) === 0) cai.set(id, (cai.get(id) ?? 0) + 1); campeoes.push(nome(e.historico.at(-1)!.campeoes['nac-a']));
  const l = (x: string[], de: (id: string) => boolean) => x.filter(de).map(nome).join(', '); console.log(ano, '| sobem à A:', l(s, (id) => serie(id) === 0), '| caem da A:', l(c, (id) => antes.get(id) === 0), '| B:', l(s, (id) => serie(id) === 1), '| C:', l(s, (id) => serie(id) === 2));
}
const conta = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${nome(id)} ${n}`).join(', '), todos = [...inicio.keys()];
console.log(`\n${anos} temporadas. Clubes diferentes na A: ${naA.size}. Sempre na A: ${[...naA].filter(([, n]) => n === anos).length}. Campeões: ${campeoes.join(', ')}`); console.log('subiram à A:', conta(sobe)); console.log('caíram da A:', conta(cai));
for (const [de, n] of [[1, 'B'], [2, 'C'], [3, 'D ou abaixo']] as const) { const l = todos.filter((id) => inicio.get(id) === de); console.log(`começaram na ${n} (${l.length}): chegaram à A ${l.filter((id) => melhor.get(id) === 0).map(nome).join(', ') || 'nenhum'} | à B ${l.filter((id) => melhor.get(id) === 1 && de > 1).map(nome).join(', ') || '-'}`); }
