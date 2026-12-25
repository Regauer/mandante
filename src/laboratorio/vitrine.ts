/** Jogador colocado à venda: quantas propostas chegam no dia seguinte, de quem e a que preço, e o que vem depois. Uso: npx tsx src/laboratorio/vitrine.ts [clube] [semente] [dias] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { lerPacote } from './pacote';
const j = Jogo.novo(lerPacote(), Number(process.argv[3] ?? 5), 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2]), c = Object.values(j.estado.clubes).find((x) => x.nomeCurto === process.argv[2]) ?? j.clube(j.ligas().find((x) => x.id === 'nac-a')!.clubes[10]), D = Number(process.argv[4] ?? 20); j.escolherClube(c.id);
const m = j.mercado, el = [...j.elenco(c.id)].sort((a, b) => overall(b) - overall(a)), l = [0, 4, 9, 14, 20, 26].map((i) => el[i]).filter(Boolean), dia0 = j.estado.dia, vistas = new Map<string, { dia: number; pct: number; quem: string }[]>(l.map((x) => [x.id, []])), ids = new Set<string>(); let sem = 0;
// um de cada vez teria de 1 a 3; com seis, um para cada
const lista = process.env.UM ? l.slice(0, 4) : l; for (const x of lista) m.alternarAVenda(x.id);
while (j.estado.dia < dia0 + D) { const p = j.continuar(); if (p.tipo === 'jogo') j.jogarDia(); if (p.tipo === 'fechamento') j.fechamento.avancar(24, true); for (const q of j.estado.propostas ?? []) if (!ids.has(q.id) && !q.emprestimo) { ids.add(q.id); const x = j.estado.jogadores[q.jogadorId], k = j.clube(q.clubeId); if (vistas.has(x.id)) vistas.get(x.id)!.push({ dia: q.dia - dia0, pct: Math.round((q.valor / m.valor(x)) * 100), quem: `${k.nomeCurto} (${Math.round(k.reputacao)})` }); else sem++; } }
console.log(`${c.nomeCurto}, reputação ${Math.round(c.reputacao)}; ofertas por quem não está à venda em ${D} dias: ${sem}`);
for (const x of lista) console.log(` ${x.apelido} ${x.posicao} ${Math.round(overall(x))}, ${j.idade(x)} anos: ${vistas.get(x.id)!.map((o) => `dia ${o.dia} ${o.quem} ${o.pct}%`).join('; ') || 'ninguém'}`);
