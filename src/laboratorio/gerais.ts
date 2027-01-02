/** Quantos jogadores existem em cada geral, no jogo novo ou numa carreira: npx tsx src/laboratorio/gerais.ts [carreira.json] [inventado] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { cru } from '../nucleo/entidades/escala';
import { overall, overallAtributos } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import { lerPacote } from './pacote';
const arq = process.argv[2], modo = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1], pac = process.argv[3] === 'inventado' ? JSON.parse(fs.readFileSync('dados/universos/inventado/universo.json', 'utf8')) : lerPacote();
const j = arq && arq !== '-' ? Jogo.carregar(fs.readFileSync(arq, 'utf8'), pac, modo) : Jogo.novo(pac, 5, 'Lab', modo), l = Object.values(j.estado.jogadores), n: Record<number, number> = {}, c: Record<number, number> = {};
for (const x of l) { const g = Math.round(overall(x)), k = Math.round(cru(overallAtributos(x.atr, x.posicao))); n[g] = (n[g] ?? 0) + 1; c[k] = (c[k] ?? 0) + 1; }
const maior = Math.max(...Object.values(n)); console.log(`${l.length} jogadores; o geral mais comum tem ${((100 * maior) / l.length).toFixed(1)}%`);
for (let g = 15; g < 95; g++) if (n[g] || c[g]) console.log(String(g).padStart(3), String(n[g] ?? 0).padStart(5), '#'.repeat(Math.round((60 * (n[g] ?? 0)) / maior)).padEnd(61), 'por baixo', c[g] ?? 0);
const por = new Map<string, Jogador[]>(); for (const x of l) if (x.clubeId) por.set(x.clubeId, [...(por.get(x.clubeId) ?? []), x]); let soma = 0, tres = 0;
for (const e of por.values()) { const k: Record<number, number> = {}; for (const x of e) { const g = Math.round(overall(x)); k[g] = (k[g] ?? 0) + 1; } const m = Math.max(...Object.values(k)); soma += m; if (m >= 6) tres++; }
console.log(`no mesmo elenco, o maior grupo com geral igual tem ${(soma / por.size).toFixed(1)} jogadores; ${((100 * tres) / por.size).toFixed(0)}% dos elencos têm 6 ou mais iguais`);
