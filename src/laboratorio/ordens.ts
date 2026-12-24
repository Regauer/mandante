/** Laboratório de ordens: o que cada ordem muda entre dois times iguais. Uso: npx tsx src/laboratorio/ordens.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import type { Ordem, Posicao } from '../nucleo/entidades/tipos';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { ORDENS } from '../nucleo/tatica/ordens';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 900);
const j = Jogo.novo(
  lerPacote(),
  5,
  'L',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const c = Object.values(j.estado.clubes).filter((x) => x.reputacao > 72 && x.reputacao < 80);
const t0 = { ...taticaPadrao(), formacao: '4-3-3' as const };
const vagas = vagasDaTatica(t0);

function medir(pos: Posicao[], o: Ordem | null, colar = false) {
  let pts = 0;
  let gf = 0;
  let gs = 0;
  let passes = 0;
  let chutes = 0;
  let nota = 0;
  let nn = 0;
  let alvoNota = 0;

  for (let n = 0; n < N; n++) {
    const clube = c[n % c.length];
    const el = j.elenco(clube.id).map((x) => ({
      ...x,
      condicao: 100,
      moral: 70,
      lesaoDias: 0,
      suspensoJogos: 0,
      naSelecao: 0,
    }));
    const e = escalar(el, t0);
    const rival = e.titulares.map((x) => ({
      ...x,
      jogador: { ...x.jogador, id: `r${x.jogador.id}` },
    }));
    const alvos = e.titulares.filter((x) => pos.includes(vagas[x.vaga].pos));
    const ordens: Record<string, Ordem> = {};
    const craque = [...rival]
      .filter((x) => ['ATA', 'PD', 'PE'].includes(vagas[x.vaga].pos))
      .sort(
        (a, b) =>
          b.jogador.atr.drible +
          b.jogador.atr.finalizacao -
          a.jogador.atr.drible -
          a.jogador.atr.finalizacao,
      )[0];
    if (o) {
      for (const a of alvos.slice(0, colar ? 1 : 9)) {
        ordens[a.jogador.id] = colar ? { ...o, marca: craque.jogador.id } : o;
      }
    }
    const meu = { clubeId: 'a', tatica: { ...t0, ordens }, titulares: e.titulares, banco: [] };
    const dele = { clubeId: 'b', tatica: t0, titulares: rival, banco: [] };
    const casa = n % 2 === 0;
    const r = simularPartida({
      mandante: casa ? meu : dele,
      visitante: casa ? dele : meu,
      semente: n * 13 + 1,
      registrarEventos: false,
      neutro: true,
    });
    const l = casa ? 0 : 1;
    gf += r.placar[l];
    gs += r.placar[1 - l];
    pts += r.placar[l] > r.placar[1 - l] ? 3 : r.placar[l] === r.placar[1 - l] ? 1 : 0;
    passes += r.estat[l].passes;
    chutes += r.estat[l].finalizacoes;
    for (const p of r.participacoes) {
      if (alvos.some((a) => a.jogador.id === p.jogadorId)) {
        nota += p.nota;
        nn++;
      }
      if (p.jogadorId === craque.jogador.id) alvoNota += p.nota;
    }
  }

  return {
    pts: pts / N,
    gf: gf / N,
    gs: gs / N,
    passes: passes / N,
    chutes: chutes / N,
    nota: nota / nn,
    alvo: alvoNota / N,
  };
}

const casos: [string, Posicao[], Ordem, boolean?][] = [
  ['laterais ficam atrás', ['LD', 'LE'], { movimento: 'segurar' }],
  ['laterais sobem', ['LD', 'LE'], { movimento: 'subir' }],
  ['pontas abrem', ['PD', 'PE'], { movimento: 'abrir' }],
  ['pontas por dentro', ['PD', 'PE'], { movimento: 'dentro' }],
  ['centroavante vem buscar', ['ATA'], { movimento: 'buscar' }],
  ['centroavante nas costas', ['ATA'], { movimento: 'costas' }],
  ['meias sobem', ['MC'], { movimento: 'subir' }],
  ['pontas partem p/ cima', ['PD', 'PE'], { decisao: 'arriscar' }],
  ['meias tocam simples', ['MC', 'VOL'], { decisao: 'simples' }],
  ['meias lançam', ['MC'], { decisao: 'lancar' }],
  ['ataque chuta mais', ['ATA', 'PD', 'PE'], { decisao: 'chutar' }],
  ['meias caçam a bola', ['MC'], { defesa: 'pressionar' }],
  ['zaga não sai do lugar', ['ZAG'], { defesa: 'guardar' }],
  ['volante cola no craque', ['VOL'], { defesa: 'marcar' }, true],
];
const base = medir(['LD'], null),
  f = (v: number) => v.toFixed(2);
console.log(
  'ordem'.padEnd(26),
  'pontos  gols+ gols- chutes nota | erro ±',
  f((1.3 / Math.sqrt(N)) * 1.96),
);

console.log(
  'sem ordem'.padEnd(26),
  f(base.pts),
  ' ',
  f(base.gf),
  f(base.gs),
  f(base.chutes),
  ' craque rival',
  f(base.alvo),
);

for (const [n, p, o, colar] of casos.filter(
  (x) => !process.argv[3] || x[0].includes(process.argv[3]),
)) {
  const r = medir(p, o, colar);

  console.log(
    n.padEnd(26),
    f(r.pts),
    ' ',
    f(r.gf),
    f(r.gs),
    f(r.chutes),
    f(r.nota),
    colar ? `craque rival ${f(r.alvo)}` : '',
  );
}
void ORDENS;
