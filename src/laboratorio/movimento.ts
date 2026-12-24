/** De onde vêm os metros: tempo, velocidade e pique por tarefa (forma, volta, pressão, corrida…) e por posição, do andar ao pique. Uso: npx tsx src/laboratorio/movimento.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

interface Soma {
  n: number;
  m: number;
  and: number;
  tro: number;
  cor: number;
  piq: number;
}

const novo = (): Soma => ({ n: 0, m: 0, and: 0, tro: 0, cor: 0, piq: 0 });
const porTarefa = new Map<string, Soma>();
const porPos = new Map<string, Soma>();
const J = Number(process.argv[2] ?? 3);

const pos = (mapa: Map<string, Soma>, k: string, v: number) => {
  const s = mapa.get(k) ?? mapa.set(k, novo()).get(k)!;
  s.n++;
  s.m += v;

  if (v < 2) {
    s.and++;
  } else if (v < 4) {
    s.tro++;
  } else if (v < 5.5) {
    s.cor++;
  } else {
    s.piq++;
  }
};

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);
let total = 0;

for (let n = 0; n < J; n++) {
  const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n);
  const ts = ([0, 1] as const).map((l) => ({
    ...taticaPadrao(),
    formacao: v.entradas[l].tatica.formacao,
  }));

  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(ts[l]);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((t) => ({ jogador: t.jogador, vaga: g[t.vaga], i: t.vaga })),
        tatica: () => ts[l],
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
  const dentro = cena as unknown as {
    pressiona: unknown;
    parada: number;
    preso: boolean;
    recebe: unknown;
  };

  for (let k = 0; !fim && k < 27000; k++) {
    cena.passo(1 / 30);
    c.passo(1 / 30);
    if (k % 6) continue;
    for (const a of cena.agentes) {
      const w = Math.hypot(a.vx, a.vy);
      const atk = a.lado === cena.posse;
      const atraso = !atk && (a.lado === 0 ? a.x - a.tx : a.tx - a.x) > (a.naLinha ? 3 : 9);
      const t = dentro.parada
        ? 'bola parada'
        : a.vaga.pos === 'GOL'
          ? 'goleiro'
          : a === cena.dono
            ? 'com a bola'
            : a.alvo
              ? 'indo receber/cumprir'
              : a.corrida > 0
                ? 'corrida nas costas'
                : a === dentro.pressiona
                  ? 'pressiona'
                  : a.segue
                    ? 'acompanha corrida'
                    : atraso
                      ? a.naLinha
                        ? 'linha voltando'
                        : 'meio voltando'
                      : atk
                        ? 'forma com a bola'
                        : a.naLinha
                          ? 'forma da linha'
                          : 'forma sem a bola';
      pos(porTarefa, t, w);
      if (!dentro.parada) pos(porPos, a.vaga.pos, w);
      total++;
    }
  }
}

const f = (v: number, c = 0) => v.toFixed(c).padStart(7);
const linha = (k: string, s: Soma) =>
  console.log(
    k.padEnd(24),
    f((s.n / total) * 100, 1),
    f((s.m / s.n) * 60),
    f((s.and / s.n) * 100),
    f((s.tro / s.n) * 100),
    f((s.cor / s.n) * 100),
    f((s.piq / s.n) * 100, 1),
    f((s.piq / total) * 100, 2),
  );

for (const [n, m] of [
  ['tarefa', porTarefa],
  ['posição', porPos],
] as const) {
  console.log(`\n${n.padEnd(24)} % tempo   m/min   anda%  trote%  corre%  pique%  peso no pique`);
  [...m].sort((a, b) => b[1].n - a[1].n).forEach(([k, s]) => linha(k, s));
}
