/** Quantos jogadores estão no último ano de contrato, por ano e por lugar no elenco, e quantos ficam sem clube. Uso: npx tsx src/laboratorio/contratos-no-fim.ts [anos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { lerPacote } from './pacote';
const anos = Number(process.argv[2] ?? 1), j = Jogo.novo(lerPacote(), 5, 'L', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]);
const ver = () => { const q: Record<string, [number, number]> = {}; let n = 0, f = 0, livres = 0, bons = 0, folha = 0; for (const c of Object.values(j.estado.clubes)) { const el = j.elenco(c.id); folha += folhaSalarial(el); [...el].sort((a, b) => overall(b) - overall(a)).forEach((x, i) => { if (!x.contrato) return; const k = i < 11 ? 'titular' : i < 18 ? 'opção' : i < 25 ? 'reserva' : 'resto', acaba = x.contrato.fim <= j.estado.temporada; (q[k] ??= [0, 0])[1]++; n++; if (acaba) { q[k][0]++; f++; if (overall(x) >= 75) bons++; } }); } for (const x of Object.values(j.estado.jogadores)) if (!x.clubeId) livres++; console.log(j.estado.temporada, `no último ano: ${f} de ${n} (${Math.round((100 * f) / n)}%)`, Object.entries(q).map(([k, v]) => `${k} ${Math.round((100 * v[0]) / v[1])}%`).join(', '), `| de geral 75+: ${bons} | sem clube ${livres} | folha do mundo ${Math.round(folha / 1e6)} mi`); };
ver(); const t0 = Date.now(); const X = j as unknown as { encerrarTemporada(): void; iniciarNovaTemporada(): void };
for (let a = 0; a < anos; a++) { while (!j.estado.calendario.temporadaEncerrada && j.estado.dia < j.estado.calendario.fimTemporada && process.argv[3] === 'jogando') j.continuar(); X.encerrarTemporada(); j.estado.dia = j.estado.calendario.viradaAno; X.iniciarNovaTemporada(); ver(); } console.log(Math.round((Date.now() - t0) / 1000), 's');
