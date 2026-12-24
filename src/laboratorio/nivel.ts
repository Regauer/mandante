/** O nível aparece? O mesmo jogador comum, bom e craque, no motor e no movimento. Uso: npx tsx src/laboratorio/nivel.ts [jogos do motor] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { corpoDe } from '../interface/partida/corpo';
import type { Jogador, Posicao } from '../nucleo/entidades/tipos';
import { recentrar } from '../nucleo/gerador/jogador';
import { Motor } from '../nucleo/motor-partidas/motor';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { escalar } from '../nucleo/tatica/escalacao';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 250);
const j = Jogo.novo(
  lerPacote(),
  5,
  'L',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const t0 = { ...taticaPadrao(), formacao: '4-3-3' as const };
const V = vagasDaTatica(t0);
const clube = Object.values(j.estado.clubes).filter((c) => c.reputacao > 70 && c.reputacao < 76)[1];
const el = j.elenco(clube.id).map((x) => ({
  ...x,
  condicao: 100,
  moral: 70,
  lesaoDias: 0,
  suspensoJogos: 0,
  naSelecao: 0,
}));
const E = escalar(el, t0);
const med = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const f = (v: number, c = 1) => v.toFixed(c);

const no = (x: Jogador, g: number, pos: Posicao): Jogador => {
  const y = structuredClone(x);
  recentrar(y.atr, pos, g);
  return y;
};
console.log(`motor: ${N} jogos por linha, companheiros e rivais iguais`);
console.log('posição nível'.padEnd(16), ' nota  gols assist toques duelos% perdas');

for (const pos of ['ZAG', 'VOL', 'PD', 'ATA'] as Posicao[]) {
  for (const g of [58, 72, 86]) {
    const r = {
      nota: [] as number[],
      gols: [] as number[],
      as: [] as number[],
      toq: [] as number[],
      g: 0,
      p: 0,
      perd: [] as number[],
    };
    for (let n = 0; n < N; n++) {
      const i = E.titulares.findIndex((x) => V[x.vaga].pos === pos);
      const meus = E.titulares.map((x, k) =>
        k === i ? { ...x, jogador: no(x.jogador, g, pos) } : x,
      );
      const deles = E.titulares.map((x) => ({
        ...x,
        jogador: { ...x.jogador, id: `r${x.jogador.id}` },
      }));
      const m = new Motor({
        mandante: { clubeId: 'a', tatica: t0, titulares: meus, banco: [] },
        visitante: { clubeId: 'b', tatica: t0, titulares: deles, banco: [] },
        semente: n * 7 + 3,
        registrarEventos: false,
        neutro: true,
      });
      m.comecar();
      while (m.passo());
      const id = meus[i].jogador.id;
      const s = m.situacao(0).emCampo.find((x) => x.jogador.id === id);
      const p = m.finalizar().participacoes.find((x) => x.jogadorId === id)!;
      r.nota.push(p.nota);
      r.gols.push(p.gols);
      r.as.push(p.assistencias);
      if (s) {
        r.toq.push(s.toques);
        r.g += s.duelos[0];
        r.p += s.duelos[1];
        r.perd.push(s.perdas);
      }
    }
    console.log(
      `${pos} ${g}`.padEnd(16),
      f(med(r.nota), 2),
      f(med(r.gols), 2),
      ' ',
      f(med(r.as), 2),
      ' ',
      f(med(r.toq)).padStart(5),
      ' ',
      f((r.g / (r.g + r.p)) * 100).padStart(5),
      ' ',
      f(med(r.perd)),
    );
  }
}
console.log('\nmovimento: um jogo inteiro por nível');

console.log(
  'posição nível'.padEnd(16),
  'pico m/s  arranque  bola no pé s  tira do marcador m  fora da linha m',
);

for (const pos of ['PD', 'ZAG'] as Posicao[]) {
  for (const g of [58, 72, 86]) {
    const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);
    let pico = 0;
    const acel: number[] = [];
    const toque: number[] = [];
    const perto: number[] = [];
    const linha: number[] = [];
    for (const n of [0, 1]) {
      const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n);
      let alvo = '';
      const c = new Cena(
        ([0, 1] as const).map((l) => ({
          clube: v.clube(l),
          jogadores: v.inicial[l].map((t) => {
            const vagas = vagasDaTatica(v.entradas[l].tatica);
            const eh = l === 0 && !alvo && vagas[t.vaga].pos === pos;
            if (eh) alvo = t.jogador.id;
            return {
              jogador: eh ? no(t.jogador, g, pos) : t.jogador,
              vaga: vagas[t.vaga],
              i: t.vaga,
            };
          }),
          tatica: () => v.entradas[l].tatica,
        })),
      );
      if (!alvo) continue;
      let fim = false;
      const k = new Condutor(v, c, {
        corrido: () => true,
        pulo() {},
        penalti() {
          v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
        },
        momento: (e) =>
          ['gol', 'penalti', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.1,
        registrar(e) {
          if (e.tipo === 'fim') fim = true;
        },
      });
      c.aoSom = (s) => {
        if (['gol', 'defesa', 'quase', 'trave'].includes(s)) k.confirmar();
      };
      let va = 0,
        com = 0;
      for (let q = 0; !fim && q < 27000; q++) {
        c.passo(1 / 30);
        k.passo(1 / 30);
        const a = c.agente(alvo);
        if (!a) break;
        const w = Math.hypot(a.vx, a.vy);
        if (!a.alvo) {
          pico = Math.max(pico, w);
          if (w - va > 0.02) acel.push((w - va) * 30);
        }
        va = w;
        if (c.dono === a) {
          com += 1 / 30;
        } else if (com) {
          toque.push(com);
          com = 0;
        }
        if (q % 15) continue;
        const h = c.agentes.filter((o) => o.lado === 1 && o.vaga.pos !== 'GOL');
        if (c.posse === 0 && a.x > 60) {
          perto.push(Math.min(...h.map((o) => Math.hypot(o.x - a.x, o.y - a.y))));
        }
        if (c.posse === 1 && a.naLinha) {
          const z = c.agentes.filter((o) => o.naLinha && o.lado === 0);
          if (z.length > 2) linha.push(Math.abs(a.x - med(z.map((o) => o.x))));
        }
      }
    }
    console.log(
      `${pos} ${g}`.padEnd(16),
      f(pico).padStart(6),
      f(med(acel), 2).padStart(9),
      f(med(toque), 2).padStart(11),
      f(med(perto)).padStart(15),
      (linha.length ? f(med(linha)) : '–').padStart(16),
    );
  }
}
void corpoDe;
