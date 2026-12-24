/** Prova das táticas: o que cada escolha deveria causar no futebol e se causa aqui, no resultado (motor) e no movimento (campo). Uso: npx tsx src/laboratorio/prova-taticas.ts motor|campo [jogos] [parte de partes] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { Tatica } from '../nucleo/entidades/tipos';
import { Motor } from '../nucleo/motor-partidas/motor';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { escalar } from '../nucleo/tatica/escalacao';
import { lerPacote } from './pacote';
type M = Record<string, number>;

const med = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
const base: Tatica = { ...taticaPadrao(), formacao: '4-3-3' };

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 72);

const T: Record<string, Partial<Tatica>> = {
  'linha alta': { linha: 'alta' },
  'linha baixa': { linha: 'baixa' },
  'pressão alta': { pressao: 'alta' },
  'pressão baixa': { pressao: 'baixa' },
  ofensiva: { mentalidade: 'ofensiva' },
  defensiva: { mentalidade: 'defensiva' },
  'ritmo rápido': { ritmo: 'rapido' },
  'ritmo lento': { ritmo: 'lento' },
  posse: { estilo: 'posse' },
  pontas: { estilo: 'pontas' },
  direto: { estilo: 'direto' },
  contra: { estilo: 'contra' },
  '3-5-2': { formacao: '3-5-2' },
  '4-4-2': { formacao: '4-4-2' },
  '4-2-3-1': { formacao: '4-2-3-1' },
  '4-1-4-1': { formacao: '4-1-4-1' },
};

/** [escolha, medida, diferença mínima esperada contra a tática neutra, em % (motor) ou na unidade (campo)] */
const MOTOR: [string, string, number][] = [
  ['linha alta', 'impedimentos do rival', 25],
  ['linha alta', 'rival nas costas', 25],
  ['linha baixa', 'impedimentos do rival', -10],
  ['linha baixa', 'rival nas costas', -10],
  ['pressão alta', 'roubadas no ataque', 12],
  ['pressão alta', 'fôlego no fim', -3],
  ['pressão baixa', 'roubadas no ataque', -8],
  ['pressão baixa', 'fôlego no fim', 2],
  ['pressão alta', 'acerto do rival', -1.5],
  ['ofensiva', 'xG a favor', 5],
  ['ofensiva', 'xG contra', 5],
  ['defensiva', 'xG a favor', -5],
  ['defensiva', 'xG contra', -5],
  ['ritmo rápido', 'xG contra', 3],
  ['ritmo rápido', 'fôlego no fim', -1],
  ['ritmo lento', 'fôlego no fim', 1],
  ['posse', 'posse', 6],
  ['posse', 'passes', 15],
  ['direto', 'passes', -10],
  ['direto', 'bolas longas', 40],
  ['pontas', 'cruzamentos', 15],
  ['contra', 'chutes em contra-ataque', 15],
];

const CAMPO: [string, string, number][] = [
  ['linha alta', 'última linha (m do gol)', 2.5],
  ['linha baixa', 'última linha (m do gol)', -2.5],
  ['pressão alta', 'aperto na saída do rival (m)', -0.7],
  ['pressão baixa', 'aperto no meio-campo (m)', 0.7],
  ['pressão alta', 'recupera em 5 s apertando alto (%)', 999],
  ['ofensiva', 'última linha (m do gol)', 1],
  ['defensiva', 'última linha (m do gol)', -1.5],
  ['ofensiva', 'laterais no ataque (m)', 1],
  ['defensiva', 'laterais no ataque (m)', -1.5],
  ['posse', 'passe (m)', -1],
  ['posse', 'laterais viram volante (por jogo)', 1],
  ['posse', 'triângulos (%)', 2],
  ['direto', 'passe (m)', 1.5],
  ['pontas', 'bola na faixa lateral (%)', 2],
  ['contra', 'última linha (m do gol)', -1.5],
  ['contra', 'contra-ataques (por jogo)', 1.5],
  ['3-5-2', 'defensores na última linha', 0.4],
  ['3-5-2', 'laterais no ataque (m)', 2],
  ['3-5-2', 'duplas de ataque (por jogo)', 2],
  ['4-4-2', 'duplas de ataque (por jogo)', 2],
];

function motor(t: Partial<Tatica>, N: number): M {
  const s: Record<string, number> = {};
  const mais = (k: string, v: number) => {
    s[k] = (s[k] ?? 0) + v;
  };

  for (let i = 0; i < N; i++) {
    const c = cs[i % cs.length].id;
    const el = j.elenco(c);
    const tt = { ...base, ...t } as Tatica;
    const mk = (id: string, x: Tatica) => {
      const e = escalar(
        el.map((p) => ({
          ...p,
          id: p.id + id,
          condicao: 100,
          moral: 70,
          lesaoDias: 0,
          suspensoJogos: 0,
          naSelecao: 0,
        })),
        x,
      );
      return { clubeId: c + id, tatica: x, titulares: e.titulares, banco: [] };
    };
    const m = new Motor({
      mandante: mk('a', tt),
      visitante: mk('b', base),
      semente: i + 1,
      registrarEventos: true,
      neutro: true,
    });
    const Y = m as unknown as { passe(...a: unknown[]): void };
    const pf = Y.passe.bind(m);
    Y.passe = (c, atk, pr, longo) => {
      if (longo && (atk as { lado: number }).lado === 0) mais('bolas longas', 1);
      pf(c, atk, pr, longo);
    };
    m.comecar();
    while (m.passo());
    const r = m.finalizar();
    const [a, b] = r.estat;
    const E = r.eventos;
    const seg = (e: (typeof E)[0]) => (e.min - 1) * 60 + (e.seg ?? 0);
    mais('impedimentos do rival', b.impedimentos ?? 0);
    mais('rival nas costas', b.nasCostas ?? 0);
    mais('roubadas no ataque', a.roubadasNoAtaque ?? 0);
    mais('acerto do rival', b.passesCertos / b.passes);
    mais('xG a favor', a.xg);
    mais('xG contra', b.xg);
    mais('posse', a.posse);
    mais('passes', a.passes);
    mais(
      'fôlego no fim',
      med(
        r.participacoes.filter((p) => p.lado === 0 && p.minutos > 80).map((p) => p.condicaoFinal),
      ),
    );
    mais('cruzamentos', E.filter((e) => e.tipo === 'cruzamento' && e.lado === 0).length);
    E.forEach((e, k) => {
      if (
        ['desarme', 'passeErrado'].includes(e.tipo) &&
        (e.tipo === 'desarme' ? e.lado === 0 : e.lado === 1)
      ) {
        for (let h = k + 1; h < E.length && seg(E[h]) - seg(e) < 20; h++) {
          if (
            (['gol', 'fora'].includes(E[h].tipo) && E[h].lado === 0) ||
            (['defesa', 'bloqueio'].includes(E[h].tipo) && E[h].lado === 1)
          ) {
            mais('chutes em contra-ataque', 1);
            break;
          }
        }
      }
    });
  }

  for (const k in s) {
    s[k] /= N;
  }
  return s;
}

function campo(t: Partial<Tatica>, N: number): M {
  const L: Record<string, number[]> = {};
  const p = (k: string, v: number) => (L[k] ??= []).push(v);
  const cont: M = {};

  for (let n = 0; n < N; n++) {
    const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n);
    const ts = [{ ...base, ...t }, taticaPadrao()] as Tatica[];
    const cena = new Cena(
      ([0, 1] as const).map((l) => {
        const g = vagasDaTatica(ts[l]);
        return {
          clube: v.clube(l),
          jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })),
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
        ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
        (e.xg ?? 0) > 0.1,
      registrar(e) {
        if (e.tipo === 'fim') fim = true;
      },
    });
    cena.aoSom = (s) => {
      if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
    };
    const X = cena as unknown as {
      parada: number;
      desdePerda: number;
      pressiona: { x: number; y: number } | null;
    };
    let apertou = -1;
    let d0 = null as { id: string; lado: number; x: number; y: number } | null;
    let ult: string[] = [];
    for (let k = 0; !fim && k < 27000; k++) {
      cena.passo(1 / 30);
      c.passo(1 / 30);
      if (X.parada) {
        d0 = null;
        ult = [];
        continue;
      }
      const d = cena.dono;
      if (d && d.id !== d0?.id) {
        if (d0 && d0.lado === 0 && d.lado === 0) p('passe (m)', Math.hypot(d.x - d0.x, d.y - d0.y));
        if (d.lado === 0) {
          ult.push(d.id);
          if (ult.length > 2) {
            p(
              'triângulos (%)',
              new Set(ult.slice(-3)).size === 3 &&
                ult.slice(-3).every((a, q, w) => {
                  const z = cena.agente(a);
                  const y = cena.agente(w[(q + 1) % 3]);
                  return !!z && !!y && Math.hypot(z.x - y.x, z.y - y.y) < 25;
                })
                ? 100
                : 0,
            );
          }
        } else {
          ult = [];
        }
      }
      if (d) d0 = { id: d.id, lado: d.lado, x: d.x, y: d.y };
      if (apertou >= 0 && (cena.dono?.lado === 0 || k - apertou > 150)) {
        p('recupera em 5 s apertando alto (%)', cena.dono?.lado === 0 ? 100 : 0);
        apertou = -1 - k;
      } else if (
        apertou < 0 &&
        k + apertou > 60 &&
        d &&
        d.lado === 1 &&
        d.x > 62 &&
        X.pressiona &&
        Math.hypot(X.pressiona.x - d.x, X.pressiona.y - d.y) < 6.4
      ) {
        apertou = k;
      }
      if (k % 10) continue;
      const eu = cena.agentes.filter((a) => a.lado === 0 && a.vaga.pos !== 'GOL');
      const xs = eu.map((a) => a.x).sort((a, b) => a - b);
      const b = cena.bola;
      if (cena.posse === 1 && X.desdePerda > 3) {
        p('última linha (m do gol)', xs[1]);
        if (b.x < 60 && X.desdePerda > 6) {
          p('defensores na última linha', xs.filter((x) => x < xs[1] + 4.5).length);
        }
        if (b.x > 48 && b.x < 66 && X.pressiona && cena.dono?.lado === 1) {
          p('aperto no meio-campo (m)', Math.hypot(X.pressiona.x - b.x, X.pressiona.y - b.y));
        }
        if (b.x > 65 && X.pressiona) {
          p('aperto na saída do rival (m)', Math.hypot(X.pressiona.x - b.x, X.pressiona.y - b.y));
        }
      }
      if (cena.posse === 0) {
        p('bola na faixa lateral (%)', Math.abs(b.y - 34) > 18 ? 100 : 0);
        if (X.desdePerda > 3 && b.x > 50) {
          p(
            'laterais no ataque (m)',
            med(eu.filter((a) => a.vaga.pos === 'LD' || a.vaga.pos === 'LE').map((a) => a.x)),
          );
        }
      }
    }
    const q = (k: string) => (cena.contagem[`0${k}`] ?? 0) / N;
    cont['laterais viram volante (por jogo)'] =
      (cont['laterais viram volante (por jogo)'] ?? 0) + q('lateralPorDentro');
    cont['contra-ataques (por jogo)'] =
      (cont['contra-ataques (por jogo)'] ?? 0) + q('contraAtaque');
    cont['duplas de ataque (por jogo)'] = (cont['duplas de ataque (por jogo)'] ?? 0) + q('dupla');
  }
  return { ...Object.fromEntries(Object.entries(L).map(([k, l]) => [k, med(l)])), ...cont };
}

const eMotor = process.argv[2] === 'motor';
const N = Number(process.argv[3] ?? (eMotor ? 500 : 3));
const [parte, partes] = (process.argv[4] ?? '0/1').split('/').map(Number);
const prova = eMotor ? MOTOR : CAMPO;
const f = eMotor ? motor : campo;
const nomes = [...new Set(prova.map((p) => p[0]))].filter((_, i) => i % partes === parte);
const B = f({}, N);
let ok = 0,
  tot = 0;

for (const n of nomes) {
  const r = f(T[n], N);

  for (const [q, k, min] of prova) {
    if (q === n) {
      const a = B[k] ?? 0;
      const b = r[k] ?? 0;
      const refer = min === 999;
      const d = eMotor
        ? k === 'fôlego no fim' || k === 'posse'
          ? b - a
          : (b / a - 1) * 100
        : b - a;
      const certo = refer ? b > 10 && b < 26 : min > 0 ? d >= min : d <= min;
      tot++;
      if (certo) ok++;
      console.log(
        certo ? '✔' : '✘',
        n.padEnd(14),
        k.padEnd(34),
        `${a.toFixed(2)} → ${b.toFixed(2)}`.padEnd(20),
        `${d > 0 ? '+' : ''}${d.toFixed(1)}${eMotor && k !== 'fôlego no fim' && k !== 'posse' ? '%' : ''}`.padStart(
          8,
        ),
        refer ? ' real 17,1 (8.607 pressões)' : ` esperado ${min > 0 ? '≥ +' : '≤ '}${min}`,
      );
    }
  }
}
console.log(`${ok} de ${tot}`);
