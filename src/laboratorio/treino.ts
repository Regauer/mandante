/** Velocidade da evolução: o mesmo elenco com e sem treino de geral, vagas sempre cheias. Só o Brasil. Uso: npx tsx src/laboratorio/treino.ts <sem|com|tabela> [temporadas] [semente] [clube] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { REFORCO, diasParaReforco, limiteDeReforcos } from '../nucleo/desenvolvimento/aprendizado';
import type { Jogador } from '../nucleo/entidades/tipos';
import { lerPacote } from './pacote';

const modo = process.argv[2] ?? 'com', T = Number(process.argv[3] ?? 2), S = Number(process.argv[4] ?? 5), nome = process.argv[5] ?? 'Constelação', pacote = lerPacote(); pacote.competicoes = pacote.competicoes.filter((c) => (c.pais ?? 'BRA') === 'BRA');
// para comparar regras sem mudar os dados: SEMANAS=6 LIMITE=-1
if (process.env.SEMANAS) REFORCO.semanas = Number(process.env.SEMANAS); if (process.env.LIMITE) REFORCO.limite = REFORCO.limite.map(([ate, n]) => [ate, Math.max(1, n + Number(process.env.LIMITE))]);
const jogo = Jogo.novo(pacote, S, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find((m: { id: string }) => m.id === 'equilibrado')), e = jogo.estado, id = Object.values(e.clubes).find((c) => c.nomeCurto === nome)!.id; jogo.escolherClube(id);
if (modo === 'tabela') {
  const base = Object.values(e.jogadores); console.log(`CT ${jogo.clube(id).nivelTreino}, vagas ${jogo.treino.vagas()}`);
  for (const idade of [18, 21, 24, 27, 31]) { const l = [65, 72, 78, 84].map((g) => { const j = base.filter((x) => Math.abs(overall(x) - g) < 1).slice(0, 40), d = (n: number) => Math.round(j.reduce((s, x) => s + diasParaReforco(x, idade, jogo.clube(id).nivelTreino, n), 0) / j.length), n = limiteDeReforcos(idade), todos = Array.from({ length: n }, (_, i) => d(i)); return `geral ${g}: ${todos.join('+')} = ${todos.reduce((a, b) => a + b, 0)} dias`; }); console.log(`${idade} anos (máx. ${limiteDeReforcos(idade)}/ano) | ${l.join(' | ')}`); }
  process.exit(0);
}
const ini = new Map(jogo.elenco(id).filter((j) => !j.emprestimo).map((j) => [j.id, { o: overall(j), idade: jogo.idade(j), pot: j.ocultos.potencial }])), feitos = new Map<string, number>(), fotos: string[] = [];
const treinar = () => { if (modo !== 'com') return; const l = jogo.elenco(id).filter((j) => !j.aprendizado && !j.emprestimo && !jogo.treino.reforco(j).motivo).sort((a, b) => overall(b) - overall(a)).slice(0, 22).sort((a, b) => jogo.treino.reforco(a).dias - jogo.treino.reforco(b).dias); for (const j of l) if (!jogo.treino.comecar(j.id, { foco: 'posicao' }).ok) break; };
const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), foto = () => { const l = [...ini].map(([i, x]) => ({ j: e.jogadores[i] as Jogador | undefined, x })).filter((y) => y.j); fotos.push(`${e.temporada}: onze ${media(jogo.elenco(id).map((j) => overall(j)).sort((a, b) => b - a).slice(0, 11)).toFixed(1)} | ${([['até 21', 0, 21], ['22-25', 22, 25], ['26-29', 26, 29], ['30+', 30, 99]] as const).map(([n, a, b]) => { const q = l.filter(({ x }) => x.idade >= a && x.idade <= b), g = q.map(({ j, x }) => overall(j!) - x.o); return `${n} (${q.length}): média ${media(g).toFixed(1)}, maior ${Math.max(0, ...g).toFixed(1)}`; }).join(' | ')}`); };
const fim = e.temporada + T, t0 = Date.now(); let ano = e.temporada, n0 = new Map<string, number>(); treinar();
while (e.temporada < fim && Date.now() - t0 < 280000) {
  const p = jogo.continuar(); if (p.tipo === 'jogo') jogo.jogarDia(); else if (p.tipo === 'fechamento') jogo.fechamento.avancar(24, true); if (!e.gestor.clubeId) { console.log('demitido', e.temporada); jogo.escolherClube(id); }
  for (const j of jogo.elenco(id)) { const n = j.reforcos?.temporada === e.temporada ? j.reforcos.n : 0, a = n0.get(j.id) ?? 0; if (n > a) feitos.set(j.id, (feitos.get(j.id) ?? 0) + n - a); n0.set(j.id, n); }
  if (e.temporada !== ano) { ano = e.temporada; n0 = new Map(); foto(); } treinar();
}
console.log(`${nome}, ${modo} treino de geral (semanas ${REFORCO.semanas}, limite ${REFORCO.limite.map((x) => x[1]).join('/')}), CT ${jogo.clube(id).nivelTreino}, vagas ${jogo.treino.vagas()}, treinos concluídos ${[...feitos.values()].reduce((a, b) => a + b, 0)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); for (const f of fotos) console.log('  ', f);
for (const [i, n] of [...feitos].sort((a, b) => b[1] - a[1]).slice(0, 8)) { const j = e.jogadores[i], x = ini.get(i); if (j && x) console.log(`   ${j.apelido} (${x.idade}) ${x.o.toFixed(0)}/${x.pot.toFixed(0)} → ${overall(j).toFixed(0)}/${j.ocultos.potencial.toFixed(0)}, ${n} treinos`); }
