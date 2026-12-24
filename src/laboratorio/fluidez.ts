/** Fluidez quadro a quadro, a 60 por segundo: saltos, trancos, tremidas, vaivém, giros bruscos, bola aos pulos e tempo de cálculo. Uso: npx tsx src/laboratorio/fluidez.ts [jogos] [velocidade 1|2|4] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const J = Number(process.argv[2] ?? 3);
const VEL = Number(process.argv[3] ?? 1);
const DT = 1 / 60;
const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);

const N: Record<string, number> = {
  salto: 0,
  tranco: 0,
  tremida: 0,
  vaivem: 0,
  giro: 0,
  bola: 0,
  sobre: 0,
};
const exemplos: Record<string, string[]> = {};
const custo: number[] = [];
let quadros = 0,
  seg = 0;

const nota = (k: string, t: string) => {
  N[k]++;
  const l = (exemplos[k] ??= []);
  if (l.length < 5) l.push(t);
};

for (let n = 0; n < J; n++) {
  const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n);
  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(v.entradas[l].tatica);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((t) => ({ jogador: t.jogador, vaga: g[t.vaga], i: t.vaga })),
        tatica: () => v.entradas[l].tatica,
      };
    }),
  );
  let fim = false;

  const c = new Condutor(v, cena, {
    corrido: () => true,
    pulo() {},
    penalti() {
      v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
    },
    momento: (e) =>
      ['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
      (e.xg ?? 0) > 0.1,
    registrar(e) {
      if (e.tipo === 'fim') fim = true;
    },
  });
  cena.aoSom = (s) => {
    if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
  };

  const X = cena as unknown as { parada: number; preso: boolean };
  const mem = new Map<
    string,
    { x: number; y: number; vx: number; vy: number; o: number; viradas: number[]; sinal: number }
  >();
  let b = { x: cena.bola.x, y: cena.bola.y };

  for (let k = 0; !fim && k < 60 * 900; k++) {
    const t0 = performance.now();
    for (let q = 0; q < VEL; q++) {
      cena.passo(DT);
      c.passo(DT);
    }
    custo.push(performance.now() - t0);
    quadros++;
    seg += DT * VEL;
    const corte = cena.corte > 0;
    const h = DT * VEL;
    const onde = `jogo ${n} ${seg.toFixed(1)}s`;
    const bv = Math.hypot(cena.bola.x - b.x, cena.bola.y - b.y) / h;
    if (!corte && bv > 45 && !cena.reposta)
      nota('bola', `${onde} ${bv.toFixed(0)} m/s parada=${X.parada}`);
    b = { x: cena.bola.x, y: cena.bola.y };
    for (const a of cena.agentes) {
      const m = mem.get(a.id);
      if (m && !corte) {
        const vx = (a.x - m.x) / h;
        const vy = (a.y - m.y) / h;
        const w = Math.hypot(vx, vy);
        const da = Math.hypot(vx - m.vx, vy - m.vy) / h;
        const quem = `${onde} ${a.vaga.pos}${a === cena.dono ? ' com a bola' : a.alvo ? ' com alvo' : ''}${
          X.parada ? ' parada' : ''
        }`;
        if (a.espia > 0) m.viradas = [];
        if (w > 12) {
          nota('salto', `${quem} ${w.toFixed(0)} m/s`);
        } else if (da > 14) nota('tranco', `${quem} ${da.toFixed(0)} m/s²`);
        let g = a.olhar - m.o;
        while (g > Math.PI) {
          g -= 2 * Math.PI;
        }
        while (g < -Math.PI) {
          g += 2 * Math.PI;
        }
        if (Math.abs(g) / h > 14) nota('giro', `${quem} ${(Math.abs(g) / h).toFixed(0)} rad/s`);
        const s = Math.abs(g) / h > 0.8 ? Math.sign(g) : 0;
        if (s && s !== m.sinal) {
          if (m.sinal) m.viradas.push(seg);
          m.sinal = s;
        }
        m.viradas = m.viradas.filter((z) => seg - z < 1);
        if (m.viradas.length >= 4 && a.espia <= 0) {
          nota('tremida', quem);
          m.viradas = [];
        }
        if (
          w > 1.2 &&
          Math.hypot(m.vx, m.vy) > 1.2 &&
          vx * m.vx + vy * m.vy < -0.5 * w * Math.hypot(m.vx, m.vy)
        ) {
          nota('vaivem', quem);
        }
        m.x = a.x;
        m.y = a.y;
        m.vx = vx;
        m.vy = vy;
        m.o = a.olhar;
      } else {
        mem.set(a.id, {
          x: a.x,
          y: a.y,
          vx: a.vx,
          vy: a.vy,
          o: a.olhar,
          viradas: m?.viradas ?? [],
          sinal: 0,
        });
      }
    }
  }
}
custo.sort((a, b) => a - b);

const min = seg / 60 || 1;
const nomes: Record<string, string> = {
  salto: 'saltos de jogador (teletransporte)',
  tranco: 'trancos (aceleração impossível)',
  tremida: 'tremidas do olhar (4 viradas em 1 s)',
  vaivem: 'inverte o rumo de um quadro para o outro',
  giro: 'giros bruscos do corpo',
  bola: 'bola aos pulos (sem a troca suave)',
  sobre: '',
};

for (const k of Object.keys(nomes)) {
  if (nomes[k]) {
    console.log(
      nomes[k].padEnd(46),
      String(N[k]).padStart(6),
      ` ${(N[k] / min).toFixed(2)} por minuto`,
    );
    for (const e of exemplos[k] ?? []) {
      console.log('    ', e);
    }
  }
}

console.log(
  `cálculo por quadro: mediana ${custo[custo.length >> 1].toFixed(2)} ms, 99% ${custo[
    Math.floor(custo.length * 0.99)
  ].toFixed(2)} ms, pior ${custo.at(-1)!.toFixed(1)} ms (o quadro tem 16,7 ms); ${quadros} quadros`,
);
