/** Quanto demora: criar o mundo inteiro, passar os dias e salvar. Uso: npx tsx src/laboratorio/ritmo.ts [dias] [semLigas: ids separados por vírgula, para comparar] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { lerPacote } from './pacote';

const D = Number(process.argv[2] ?? 90), fora = (process.argv[3] ?? '').split(',').filter(Boolean), pacote = lerPacote(); if (fora.length) pacote.competicoes = pacote.competicoes.filter((c) => !fora.includes(c.id));
const t0 = Date.now(), jogo = Jogo.novo(pacote, 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find((m: { id: string }) => m.id === 'equilibrado')), criou = Date.now() - t0; jogo.escolherClube(jogo.ligas().find((c) => c.id === 'nac-a')!.clubes[9]);
const t1 = Date.now(), ini = jogo.estado.dia; let passos = 0, pior = 0; while (jogo.estado.dia < ini + D && Date.now() - t1 < 70000) { const t = Date.now(), d = jogo.estado.dia, p = jogo.continuar(); if (p.tipo === 'jogo') jogo.jogarDia(); if (p.tipo === 'fechamento') jogo.fechamento.avancar(24, true); passos++; pior = Math.max(pior, (Date.now() - t) / Math.max(1, jogo.estado.dia - d)); }
const andou = Date.now() - t1, dias = jogo.estado.dia - ini, t2 = Date.now(), s = jogo.serializar();
console.log(`${Object.keys(jogo.estado.clubes).length} clubes, ${Object.keys(jogo.estado.jogadores).length} jogadores | criar ${(criou / 1000).toFixed(1)} s | ${dias} dias em ${(andou / 1000).toFixed(1)} s (${(andou / dias).toFixed(0)} ms por dia, pior ${pior.toFixed(0)}) | salvar ${Date.now() - t2} ms, ${(s.length / 1e6).toFixed(1)} MB`);
