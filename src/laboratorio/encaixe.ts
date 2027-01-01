/** Montar um time que encaixa vale a pena? O mesmo elenco, com o mesmo GER, puxado para um jeito (veloz, de toque, alto e forte, que cruza), joga cada modo de jogo contra o time original. Mostra pontos por jogo e saldo de gols esperados.
 *  Uso: npx tsx src/laboratorio/encaixe.ts [jogos] [parte/partes] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overallAtributos } from '../nucleo/entidades/overall';
import { ATR_JOGO, type AtributoJogo, type Jogador, type Tatica } from '../nucleo/entidades/tipos';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { lerPacote } from './pacote';
const N = Number(process.argv[2] ?? 1200), [parte, partes] = (process.argv[3] ?? '1/1').split('/').map(Number);
const JEITOS: Record<string, [AtributoJogo[], AtributoJogo[]]> = {
  veloz: [['velocidade', 'aceleracao', 'agilidade', 'resistencia'], ['passe', 'visao', 'primeiroToque', 'cabeceio', 'tecnica']],
  'de toque': [['passe', 'visao', 'primeiroToque', 'tecnica', 'decisoes'], ['velocidade', 'aceleracao', 'cabeceio', 'forca', 'impulsao']],
  'alto e forte': [['forca', 'cabeceio', 'impulsao', 'posicionamento'], ['drible', 'velocidade', 'agilidade', 'primeiroToque']],
  'que cruza': [['cruzamento', 'cabeceio', 'impulsao', 'drible'], ['passe', 'visao', 'chuteLonge', 'desarme']],
};
const j = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), E = j.ligas().find((c) => c.id === 'nac-a')!.clubes.slice(4, 14).map((id) => { const tatica = { ...j.clube(id).tatica, estilo: 'equilibrado', mentalidade: 'equilibrada', pressao: 'media', linha: 'media', ritmo: 'normal', plano: undefined } as Tatica; return { tatica, titulares: escalar(j.elenco(id).map((x) => ({ ...x, condicao: 100, moral: 70, lesaoDias: 0 })), tatica).titulares }; });
/** Sobe uns e desce outros, e depois acerta tudo por igual para o GER da posição ficar o mesmo. */
function puxa(x: Jogador, jeito: string): Jogador { if (x.posicao === 'GOL') return x; const [mais, menos] = JEITOS[jeito], atr = { ...x.atr }, alvo = overallAtributos(x.atr, x.posicao), lim = (v: number) => Math.max(1, Math.min(99, v)); for (const a of mais) atr[a] = lim(atr[a] + 14); for (const a of menos) atr[a] = lim(atr[a] - 14); for (let k = 0; k < 6; k++) { const d = alvo - overallAtributos(atr, x.posicao); for (const a of ATR_JOGO) atr[a] = lim(atr[a] + d); } return { ...x, atr }; }
const casos = Object.keys(JEITOS).flatMap((t) => (['equilibrado', 'posse', 'pontas', 'direto', 'contra'] as const).map((e) => [t, e] as const)).filter((_, i) => i % partes === parte - 1);
for (const [jeito, estilo] of casos) { let pts = 0, xg = 0, n2 = 0; for (let i = 0; i < N; i++) { const e = E[(i >> 1) % E.length], casa = i % 2 === 0, eu = { clubeId: 'a', tatica: { ...e.tatica, estilo } as Tatica, banco: [], titulares: e.titulares.map((t) => ({ ...t, jogador: { ...puxa(t.jogador, jeito), id: t.jogador.id + 'a' } })) }, ele = { clubeId: 'b', tatica: { ...e.tatica, estilo } as Tatica, banco: [], titulares: e.titulares.map((t) => ({ ...t, jogador: { ...t.jogador, id: t.jogador.id + 'b' } })) };
  const r = simularPartida({ mandante: casa ? eu : ele, visitante: casa ? ele : eu, semente: 300 + (i >> 1), registrarEventos: false, neutro: true } as Parameters<typeof simularPartida>[0]), s = casa ? 0 : 1, d = r.placar[s] - r.placar[1 - s], x = r.estat[s].xg - r.estat[1 - s].xg; pts += d > 0 ? 3 : d === 0 ? 1 : 0; xg += x; n2 += x * x; }
  console.log(jeito.padEnd(14), estilo.padEnd(12), 'pontos', (pts / N).toFixed(2), ' xG', (xg / N).toFixed(2).padStart(5), '±' + (2 * Math.sqrt(n2 / N / N)).toFixed(2)); }
