/** Quanto rende cada preleção, cada grito repetido a partida toda e cada função individual, entre times iguais. Uso: npx tsx src/laboratorio/falas-e-funcoes.ts falas|gritos|funcoes|desenhos [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import type { Ordem, Posicao, Tatica } from '../nucleo/entidades/tipos';
import { opcoesGrito, opcoesPrelecao, type FaseFala } from '../nucleo/motor-partidas/falas';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { FORMACOES, taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { TATICAS_PRONTAS, usarPronta } from '../nucleo/tatica/montagem';
import { ORDENS, type Assunto } from '../nucleo/tatica/ordens';
import { ITENS, type ItemDoPlano } from '../nucleo/tatica/plano-de-jogo';
import { lerPacote } from './pacote';
const o = process.argv[2] ?? 'falas', N = Number(process.argv[3] ?? 900), j = Jogo.novo(lerPacote(), 5, 'L', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), A = j.ligas()[0].clubes, t0: Tatica = { ...taticaPadrao(), formacao: '4-3-3' };
const cache = new Map<string, ReturnType<typeof j.elenco>>(), el = (id: string, p = '') => cache.get(id + p) ?? cache.set(id + p, j.elenco(id).map((x) => ({ ...x, id: p + x.id, condicao: 100, moral: 70, lesaoDias: 0, suspensoJogos: 0, naSelecao: 0 }))).get(id + p)!;
function medir(nome: string, x: { t?: Tatica; fala?: FaseFala[]; ordem?: Ordem; pos?: Posicao[]; deles?: Tatica }) {
  let pts = 0, saldo = 0, cria = 0, cede = 0; for (let n = 0; n < N; n++) {
    const id = A[n % A.length], t = x.t ?? t0, d = x.deles ?? t0, e = escalar(el(id), t), f = escalar(el(id, 'r'), d), v = vagasDaTatica(t), casa = n % 2 === 0, l = casa ? 0 : 1;
    const ordens = x.ordem ? Object.fromEntries(e.titulares.filter((q) => x.pos ? x.pos.includes(v[q.vaga].pos) : v[q.vaga].pos !== 'GOL').map((q) => [q.jogador.id, x.ordem!])) : undefined;
    const meu = { clubeId: 'a', tatica: { ...t, ordens }, titulares: e.titulares, banco: e.banco, fala: x.fala }, dele = { clubeId: 'b', tatica: d, titulares: f.titulares, banco: f.banco }, r = simularPartida({ mandante: casa ? meu : dele, visitante: casa ? dele : meu, semente: n * 13 + 1, registrarEventos: false, neutro: true });
    const s = Math.sign(r.placar[l] - r.placar[1 - l]); pts += s > 0 ? 3 : s === 0 ? 1 : 0; cria += r.estat[l].xg; cede += r.estat[1 - l].xg; saldo += r.estat[l].xg - r.estat[1 - l].xg;
  } console.log(nome.padEnd(30), (pts / N).toFixed(2), 'pontos | saldo de chance', (saldo / N).toFixed(2), '| cria', (cria / N).toFixed(2), 'cede', (cede / N).toFixed(2));
}
medir('nada', {});
if (o === 'falas') for (const p of opcoesPrelecao({ forca: 0, moral: 65, jovens: 0.2, temperamento: 50, derrotas: 1, vitorias: 1, talento: 0 })) medir(p.nome, { fala: p.fases });
if (o === 'gritos') for (const p of opcoesGrito({ saldo: 0, minuto: 30, forca: 0, temperamento: 50, pressao: 60, talento: 0 })) medir(p.nome, { fala: Array.from({ length: 10 }, () => p.fases).flat() });
if (o === 'funcoes') for (const id of ['chegar', 'construir', 'entreZagueiros', 'pivo', 'area', 'cruzarCedo', 'sobra', 'recompor', 'ficarNaFrente']) for (const a of ['movimento', 'decisao', 'defesa'] as Assunto[]) { const q = ORDENS[a].find((x) => x.id === id); if (q) medir(q.nome, { ordem: { [a]: id } as Ordem, pos: q.serve, t: id === 'chegar' ? t0 : undefined }); }
if (o === 'desenhos') { for (const f of Object.keys(FORMACOES)) medir(f, { t: { ...t0, formacao: f as Tatica['formacao'] } }); for (const p of TATICAS_PRONTAS) { const v = vagasDaTatica(usarPronta(t0, p)); if (v.filter((x) => x.x >= 7.9).length >= 4 || v.filter((x) => x.pos !== 'GOL' && x.x < 3.6).length >= 5) medir(`${p.nome} ${p.desenho}`, { t: { ...t0, formacao: p.formacao, posicoes: p.posicoes } }); } }
if (o === 'plano') for (const k of (process.argv[4]?.split(',') ?? ['saida', 'lado', 'chegada', 'perdeu', 'ganhou', 'escanteio', 'ganhando', 'perdendo']) as ItemDoPlano[]) for (const q of ITENS[k].opcoes) if (q.id !== 'normal' && !(k === 'lado' && q.id === 'direita')) medir(`${ITENS[k].nome}: ${q.nome}`.slice(0, 44), { t: { ...t0, plano: { [k]: q.id } } });
if (o === 'plano-alta') for (const q of ITENS.saida.opcoes) medir(`${q.nome} contra pressão alta`, { t: { ...t0, plano: { saida: q.id } }, deles: { ...t0, pressao: 'alta' } });
