/** A tática sugerida ajuda mesmo? Time fraco contra forte e jogo parelho: a sua tática neutra contra a sugestão. Uso: npx tsx src/laboratorio/sugestao.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { sugestaoContra } from '../nucleo/tatica/montagem';
import { taticaPadrao } from '../nucleo/tatica/formacoes';
import { escalar } from '../nucleo/tatica/escalacao';
import type { Tatica } from '../nucleo/entidades/tipos';
import { lerPacote } from './pacote';
const N = Number(process.argv[2] ?? 500), j = Jogo.novo(lerPacote(), 5, 'L', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), ids = [...j.estado.competicoes['nac-a'].clubes].sort((a, b) => j.forcaElenco(b) - j.forcaElenco(a));
for (const [nome, eu, ele] of [['fraco contra forte', ids.slice(-7), ids.slice(0, 5)], ['parelho', ids.slice(6, 13), ids.slice(7, 14)]] as const) for (const modo of ['neutra', 'boa', 'melhor'] as const) {
  let p = 0, gp = 0, gc = 0; const vistas: Record<string, number> = {};
  for (let n = 0; n < N; n++) { const a = eu[n % eu.length], b = ele[(n * 3 + 1) % ele.length] === a ? ele[0] : ele[(n * 3 + 1) % ele.length], dele = j.tecnico.avulso(b, a, `s${n}`), base: Tatica = { ...taticaPadrao('4-3-3') }, s = modo === 'neutra' ? null : sugestaoContra(dele.tatica, j.forcaElenco(a) - j.forcaElenco(b), j.elenco(a), base, modo, n), t: Tatica = s ? { ...base, ...(s as unknown as Partial<Tatica>), escalacao: null } : base, e = escalar(j.elenco(a), t); if (s) vistas[s.nome] = (vistas[s.nome] ?? 0) + 1;
    const m = { clubeId: a, tatica: t, titulares: e.titulares, banco: e.banco }, v = { clubeId: b, tatica: dele.tatica, titulares: dele.titulares, banco: dele.banco, reage: dele.reage }, casa = n % 2 === 0, r = simularPartida({ mandante: casa ? m : v, visitante: casa ? v : m, semente: 900 + n, registrarEventos: false } as Parameters<typeof simularPartida>[0]), x = casa ? r.placar[0] : r.placar[1], y = casa ? r.placar[1] : r.placar[0]; gp += x; gc += y; p += x > y ? 3 : x === y ? 1 : 0; }
  console.log(nome.padEnd(20), modo.padEnd(8), (p / N).toFixed(2), 'pontos', (gp / N).toFixed(2), 'a', (gc / N).toFixed(2), Object.entries(vistas).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, q]) => `${k} ${q}`).join(', ')); }
