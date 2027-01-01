/** Quanto cada tática pronta e cada ordem dada a muita gente rende entre times iguais, e contra um time bem mais forte. Uso: npx tsx src/laboratorio/equilibrio-tatico.ts iguais|ordens|forte [jogos] [ids das táticas prontas] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import type { Ordem, Tatica } from '../nucleo/entidades/tipos';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { TATICAS_PRONTAS, usarPronta } from '../nucleo/tatica/montagem';
import { lerPacote } from './pacote';
const o = process.argv[2] ?? 'iguais', N = Number(process.argv[3] ?? 600), j = Jogo.novo(lerPacote(), 5, 'L', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), A = j.ligas()[0].clubes.map((id) => j.clube(id)).sort((a, b) => j.forcaElenco(b.id) - j.forcaElenco(a.id)), t0: Tatica = { ...taticaPadrao(), formacao: '4-3-3' };
const elencos = new Map<string, ReturnType<typeof j.elenco>>(), el = (id: string, p = '') => elencos.get(id + p) ?? elencos.set(id + p, j.elenco(id).map((x) => ({ ...x, id: p + x.id, condicao: 100, moral: 70, lesaoDias: 0, suspensoJogos: 0, naSelecao: 0 }))).get(id + p)!;
function medir(t: Tatica, ordem?: Ordem, forte = false) {
  let pts = 0, gf = 0, gs = 0; for (let n = 0; n < N; n++) {
    const a = forte ? A[A.length - 1 - (n % 4)] : A[4 + (n % 10)], b = forte ? A[Math.floor(n / 4) % 4] : a, e = escalar(el(a.id), t), f = escalar(el(b.id, 'r'), t0), v = vagasDaTatica(t), ordens = ordem ? Object.fromEntries(e.titulares.filter((x) => v[x.vaga].pos !== 'GOL').map((x) => [x.jogador.id, ordem])) : undefined;
    const meu = { clubeId: 'a', tatica: { ...t, ordens }, titulares: e.titulares, banco: e.banco }, dele = { clubeId: 'b', tatica: t0, titulares: f.titulares, banco: f.banco }, casa = n % 2 === 0, r = simularPartida({ mandante: casa ? meu : dele, visitante: casa ? dele : meu, semente: n * 13 + 1, registrarEventos: false, neutro: true }), l = casa ? 0 : 1;
    gf += r.placar[l]; gs += r.placar[1 - l]; pts += r.placar[l] > r.placar[1 - l] ? 3 : r.placar[l] === r.placar[1 - l] ? 1 : 0; } const q = (x: number) => (x / N).toFixed(2); return `${q(pts)} pontos, ${q(gf)} a ${q(gs)}`;
}
const linha = (n: string, r: string) => console.log(n.padEnd(34), r);
if (o === 'ordens') { linha('sem ordem', medir(t0)); for (const [n, x] of [['lançar em todos', { decisao: 'lancar' }], ['caçar a bola em todos', { defesa: 'pressionar' }], ['as duas', { decisao: 'lancar', defesa: 'pressionar' }], ['não sair do lugar em todos', { defesa: 'guardar' }], ['partir para cima em todos', { decisao: 'arriscar' }]] as [string, Ordem][]) linha(n, medir(t0, x)); }
else { const forte = o === 'forte'; linha('4-3-3 neutro', medir(t0, undefined, forte)); if (!process.argv[4]) { linha('só pressão baixa', medir({ ...t0, pressao: 'baixa' }, undefined, forte)); linha('só pressão alta', medir({ ...t0, pressao: 'alta' }, undefined, forte)); linha('defensiva e bloco baixo', medir({ ...t0, mentalidade: 'defensiva', linha: 'baixa' }, undefined, forte)); } for (const p of TATICAS_PRONTAS.filter((x) => !process.argv[4] || process.argv[4].split(",").includes(x.id))) linha(p.nome, medir(usarPronta(t0, p), undefined, forte)); }
