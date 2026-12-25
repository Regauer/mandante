/** Fôlego e trocas numa carreira de verdade: como os times começam, como terminam e quantas trocas fazem. Só lê o arquivo. Uso: npx tsx src/laboratorio/cansaco.ts <carreira.json> [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { Motor } from '../nucleo/motor-partidas/motor';
import { lerPacote } from './pacote';
const j = Jogo.carregar(fs.readFileSync(process.argv[2], 'utf8'), lerPacote(), JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2]), N = Number(process.argv[3] ?? 120), id = j.estado.gestor.clubeId!;
const el = j.elenco(id).filter((x) => x.lesaoDias <= 0).sort((a, b) => a.condicao - b.condicao); console.log('fôlego do elenco hoje:', el.slice(0, 14).map((x) => Math.round(x.condicao)).join(' '));
const ps = j.estado.partidas.filter((p) => p.competicaoId === 'nac-a').slice(0, N), subs: number[] = [], marcas: Record<number, number[]> = { 1: [], 60: [], 70: [], 80: [] }, sug: number[] = [], minutos: number[] = [];
for (const [n, p] of ps.entries()) {
  const m = new Motor({ mandante: j.entradaTime(p.mandanteId, p), visitante: j.entradaTime(p.visitanteId, p), semente: n + 1, registrarEventos: true }); m.comecar(); const vistos = new Set<number>();
  while (m.passo()) { const t = (m as unknown as { t: number }).t / 60; for (const k of Object.keys(marcas).map(Number)) if (t >= k && !vistos.has(k)) { vistos.add(k); for (const l of [0, 1] as const) { marcas[k].push(...m.situacao(l).emCampo.filter((x) => x.vaga.pos !== 'GOL').map((x) => x.cond)); if (k === 70) sug.push(m.sugerirTrocas(l).length); } } }
  for (const l of [0, 1] as const) subs.push(m.situacao(l).subsFeitas); for (const e of m.listaEventos) if (e.tipo === 'substituicao') minutos.push(e.min);
}
const q = (l: number[], f: number) => [...l].sort((a, b) => a - b)[Math.floor(l.length * f)], med = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
for (const k in marcas) console.log(`minuto ${k}: 10% mais cansados abaixo de ${q(marcas[k], 0.1)}, metade abaixo de ${q(marcas[k], 0.5)}, máximo ${q(marcas[k], 0.99)}`);
console.log(`trocas por time: ${med(subs).toFixed(2)}; minuto médio ${med(minutos).toFixed(0)}; sugestões aos 70: ${med(sug).toFixed(1)}`);
