/** Está fácil demais? Repete os jogos de liga de uma carreira com cada vantagem que o gestor pode somar: tática, preleção e gritos. Só lê o arquivo. Uso: npx tsx src/laboratorio/facilidade.ts <carreira.json> [jogos por adversário] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import type { Tatica } from '../nucleo/entidades/tipos';
import type { TimeEntrada } from '../nucleo/motor-partidas/motor';
import { Motor } from '../nucleo/motor-partidas/motor';
import { encaixeContra } from '../nucleo/tatica/efeitos';
import { lerPacote } from './pacote';

const N = Number(process.argv[3] ?? 6), S = Number(process.argv[4] ?? 0), modos = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')), prontas = JSON.parse(fs.readFileSync('dados/taticas-prontas.json', 'utf8'));
const jogo = Jogo.carregar(fs.readFileSync(process.argv[2], 'utf8'), lerPacote(), modos[2]), id = jogo.estado.gestor.clubeId!, eu = jogo.clube(id), minha = eu.tatica;
const so = process.env.RIVAL; const jogos = jogo.estado.partidas.filter((p) => p.competicaoId === 'nac-a' && (p.mandanteId === id || p.visitanteId === id) && (!so || [p.mandanteId, p.visitanteId].some((x) => jogo.clube(x).nomeCurto === so)));
const lista = (Array.isArray(prontas) ? prontas : prontas.taticas) as ({ nome: string; id: string; desenho?: string; descricao?: string } & Partial<Tatica>)[];
type Cena = { nome: string; t: (rival: Tatica) => Tatica; fala?: boolean; grito?: boolean };
const neutra = { ...minha, mentalidade: 'equilibrada', pressao: 'media', linha: 'media', ritmo: 'normal', estilo: 'equilibrado', ordens: undefined } as unknown as Tatica;
const K = { mentalidade: ['defensiva', 'equilibrada', 'ofensiva'], pressao: ['baixa', 'media', 'alta'], linha: ['baixa', 'media', 'alta'], ritmo: ['lento', 'normal', 'rapido'] } as const;
const encaixe = (r: Tatica) => (['posse', 'pontas', 'direto', 'contra', 'equilibrado'] as const).map((estilo) => ({ ...neutra, estilo })).sort((a, b) => encaixeContra(b, r) - encaixeContra(a, r))[0];
const cenas: Cena[] = [{ nome: 'tática neutra', t: () => neutra }, { nome: 'a tática que você usa', t: () => minha }, { nome: 'estilo que encaixa no rival', t: encaixe }, { nome: 'a sua + preleção que deu certo', t: () => minha, fala: true }, { nome: 'a sua + preleção + gritos', t: () => minha, fala: true, grito: true }];
if (process.env.PRONTAS) { cenas.length = 0; for (const p of lista) cenas.push({ nome: p.nome, t: () => ({ ...neutra, formacao: p.formacao ?? minha.formacao, estilo: p.estilo, mentalidade: p.mentalidade, pressao: p.pressao, linha: p.linha, ritmo: p.ritmo, escalacao: null, posicoes: null }) as Tatica }); }
if (process.env.UMA) { cenas.length = 0; cenas.push({ nome: 'neutra', t: () => neutra }); for (const [k, vs] of Object.entries(K)) for (const v of vs) if (neutra[k as keyof Tatica] !== v) cenas.push({ nome: `${k} ${v}`, t: () => ({ ...neutra, [k]: v }) as Tatica }); for (const estilo of ['posse', 'pontas', 'direto', 'contra'] as const) cenas.push({ nome: estilo, t: () => ({ ...neutra, estilo }) }); }
if (process.env.CENA) { const [parte, partes] = process.env.CENA.split('/').map(Number), c = cenas.filter((_, i) => i % partes === parte); cenas.length = 0; cenas.push(...c); } else console.log(`${eu.nomeCurto}: ${minha.formacao}, ${minha.mentalidade}, pressão ${minha.pressao}, linha ${minha.linha}, ritmo ${minha.ritmo}, ${minha.estilo}; rivais ${jogos.length / 2}`);
for (const c of cenas) {
  const r = [0, 0, 0], g = [0, 0]; let pts = 0, n = 0;
  for (const p of jogos) for (let s = S; s < S + N; s++) {
    const casa = p.mandanteId === id, rival = casa ? p.visitanteId : p.mandanteId, plano = jogo.entradaTime(rival, p), t = c.t(plano.tatica), guarda = eu.tatica; eu.tatica = t; const base = jogo.entradaTime(id, { ...p, prelecao: undefined }); eu.tatica = guarda;
    const zerar = (e: TimeEntrada, moral = 0): TimeEntrada => ({ ...e, titulares: e.titulares.map((x) => ({ ...x, jogador: { ...x.jogador, condicao: 92, moral: Math.min(100, x.jogador.moral + moral) } })), banco: e.banco.map((j) => ({ ...j, condicao: 95 })) });
    const meu = { ...zerar(base, c.fala ? 5 : 0), animo: c.fala ? 0.8 : undefined }, dele = zerar(plano), m = new Motor({ mandante: casa ? meu : dele, visitante: casa ? dele : meu, semente: s * 7919 + n * 31 + 5, registrarEventos: false }), lado = casa ? 0 : 1; if (c.grito) m.humano = lado; m.trocasAuto = true; m.comecar(); let ultimo = 0;
    while (m.passo()) if (c.grito) { const min = (m as unknown as { t: number }).t / 60; if (min - ultimo > 9) { ultimo = min; const o = m.gritosAgora(lado).find((x) => x.recomendada); if (o) m.gritar(lado, o.tom); } }
    const [a, b] = m.placarAtual, x = casa ? a : b, y = casa ? b : a; r[x > y ? 0 : x === y ? 1 : 2]++; g[0] += x; g[1] += y; pts += x > y ? 3 : x === y ? 1 : 0; n++;
  }
  console.log(`${c.nome.padEnd(34)} V ${((r[0] / n) * 100).toFixed(0)}%  E ${((r[1] / n) * 100).toFixed(0)}%  D ${((r[2] / n) * 100).toFixed(0)}%  gols ${(g[0] / n).toFixed(2)} x ${(g[1] / n).toFixed(2)}  pontos em 38: ${((pts / n) * 38).toFixed(0)}  (${n} jogos)`);
}
