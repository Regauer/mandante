/** Treino contínuo do geral: quantos pontos por ano ganha quem treina sem parar, por idade e nível. Uso: npx tsx src/laboratorio/treino.ts */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overall, overallAtributos } from '../nucleo/entidades/overall';
import { diasParaReforco, reforcar } from '../nucleo/desenvolvimento/aprendizado';
import { lerPacote } from './pacote';
const j0 = Jogo.novo(lerPacote(), 5, 'L', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), base = Object.values(j0.estado.jogadores).filter((x) => x.clubeId && x.posicao !== 'GOL');
console.log('Pontos em 300 dias de treino sem parar, CT 70 (só o treino individual, sem a evolução natural)\nidade'.padEnd(20), [55, 65, 72, 78, 84].map((g) => `GER ${g}`.padStart(8)).join(''));
for (const idade of [18, 21, 24, 27, 31]) console.log(String(idade).padEnd(12), [55, 65, 72, 78, 84].map((g) => { const l = base.filter((x) => Math.abs(overall(x) - g) < 1).slice(0, 30); return (l.reduce((s, x) => { const j = structuredClone(x), de = overallAtributos(j.atr, j.posicao); let dias = 300, n = 0; while (dias > 0) { const d = diasParaReforco(j, idade, 70, n), p = Math.min(1, dias / d); reforcar(j, 'posicao', p); dias -= d; n += p; } return s + overallAtributos(j.atr, j.posicao) - de; }, 0) / Math.max(1, l.length)).toFixed(1).padStart(8); }).join(''));
