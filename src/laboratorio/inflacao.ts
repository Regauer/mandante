/** Os gerais incham com treino, base e comissão? Joga temporadas só com o Brasil, com o clube do gestor treinando no máximo, e compara os melhores do país e o elenco do gestor ano a ano. Uso: npx tsx src/laboratorio/inflacao.ts [temporadas] [semente] [clube] */
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import fs from 'node:fs';
import { lerPacote } from './pacote';
const N = Number(process.argv[2] ?? 3), S = Number(process.argv[3] ?? 5), p = lerPacote(); p.competicoes = p.competicoes.filter((c) => (c.pais ?? 'BRA') === 'BRA');
const j = Jogo.novo(p, S, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2]), id = (Object.values(j.estado.clubes).find((c) => c.nomeCurto === process.argv[4]) ?? j.clube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[10])).id; j.escolherClube(id); const med = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const foto = (t: string) => { const serieA = j.ligas().find((c) => c.id === 'nac-a')!.clubes.flatMap((c) => j.elenco(c).map((x) => overall(x)).sort((a, b) => b - a).slice(0, 14)), top = Object.values(j.estado.jogadores).map((x) => overall(x)).sort((a, b) => b - a), meu = j.elenco(id).map((x) => overall(x)).sort((a, b) => b - a), base = j.base().map((x) => overall(x)).sort((a, b) => b - a); console.log(`${t}: Série A ${med(serieA).toFixed(1)} | 50 melhores ${med(top.slice(0, 50)).toFixed(1)} | acima de 84: ${top.filter((x) => x >= 84).length} | meus 14: ${med(meu.slice(0, 14)).toFixed(1)} | sem clube: ${j.livres().length} (${[...j.livres()].sort((a, b) => overall(b) - overall(a)).slice(0, 3).map((x) => `${x.apelido} ${overall(x).toFixed(0)}`).join(', ')}) | base: ${base.slice(0, 4).map((x) => x.toFixed(0)).join(' ')}`); };
foto('começo'); let ano = j.estado.temporada; const fim = ano + N, t0 = Date.now(); let ativo = j.estado.dia;
while (j.estado.temporada < fim && Date.now() - t0 < 100000) { const q = j.continuar(); if (q.tipo === 'jogo') j.jogarDia(); else if (q.tipo === 'fechamento') j.fechamento.avancar(24, true); if (!j.estado.gestor.clubeId) j.escolherClube(id);
  if (j.estado.dia > ativo + 14) { ativo = j.estado.dia; for (const x of j.elenco(id)) if (!x.aprendizado && !j.treino.reforco(x).motivo) if (!j.treino.comecar(x.id, { foco: 'posicao' }).ok) break; }
  if (j.estado.temporada !== ano) { ano = j.estado.temporada; foto(`${ano}`); } }
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
