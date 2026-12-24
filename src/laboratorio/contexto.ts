/** O que a situação do jogo muda no motor: expulsão, placar, minuto, tipo de gol, passe sob pressão, depois de roubar a bola. Uso: npx tsx src/laboratorio/contexto.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { Motor } from '../nucleo/motor-partidas/motor';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 1500);
const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const ids = j.estado.competicoes['nac-a'].clubes;
const n = ids.length;

const ent = (i: number) => {
  const a = ids[i % n];
  const b = ids[(i * 7 + 3) % n === i % n ? (i + 1) % n : (i * 7 + 3) % n];
  const d = j.estado.clubes[a].reputacao - j.estado.clubes[b].reputacao;
  const E = (id: string, v: number) => ({
    ...j.entradaTime(id),
    reage: { favorito: v > 4, azarao: v < -4 },
  });
  return { mandante: E(a, d), visitante: E(b, -d), semente: i + 1, registrarEventos: true };
};

const f = (v: number, c = 2) => v.toFixed(c);
const por15 = Array(6).fill(0);
const tipos: Record<string, number> = {};
const posseS = { perdendo: [0, 0], empatando: [0, 0], ganhando: [0, 0] };
const finS = { perdendo: [0, 0], empatando: [0, 0], ganhando: [0, 0] };

let gols = 0;
let pen = 0;
let penG = 0;
let roubo = 0;
let rouboChute = 0;
let cruz = 0;
let cruzGol = 0;
let esc = 0;
let escGol = 0;
let escChute = 0;
let imped = 0;
let falt = 0;
let faltG = 0;

for (let i = 0; i < N; i++) {
  const m = new Motor(ent(i));
  m.comecar();
  let ant = [0, 0],
    fa = [0, 0],
    ta = 0,
    vivo = true;

  while (vivo) {
    const p = m.placarAtual;
    vivo = m.passo();
    const s = [m.situacao(0), m.situacao(1)];
    for (const l of [0, 1] as const) {
      const d = p[l] - p[1 - l];
      const k = d < 0 ? 'perdendo' : d > 0 ? 'ganhando' : 'empatando';
      posseS[k][0] += s[l].posseSeg - ant[l];
      posseS[k][1] += s[0].posseSeg + s[1].posseSeg - ant[0] - ant[1];
      finS[k][0] += s[l].estat.finalizacoes - fa[l];
      finS[k][1] += Math.max(0, m.segundos - ta);
    }
    ant = s.map((x) => x.posseSeg);
    fa = s.map((x) => x.estat.finalizacoes);
    ta = m.segundos;
  }
  const r = m.finalizar(),
    E = r.eventos;

  for (const g of r.gols) {
    gols++;
    por15[Math.min(5, Math.floor((g.minuto - 1) / 15))]++;
    tipos[g.tipo] = (tipos[g.tipo] ?? 0) + 1;
  }
  imped += r.estat[0].impedimentos + r.estat[1].impedimentos;

  E.forEach((e, k) => {
    const s = (o: typeof e) => (o.min - 1) * 60 + (o.seg ?? 0);
    if (e.tipo === 'penalti') {
      pen++;
      if (E.slice(k + 1, k + 3).some((o) => o.tipo === 'gol')) penG++;
    }
    if (e.tipo === 'desarme') {
      roubo++;
      for (let h = k + 1; h < E.length && s(E[h]) - s(e) < 15; h++) {
        if (['gol', 'defesa', 'fora', 'bloqueio'].includes(E[h].tipo)) {
          rouboChute++;
          break;
        }
      }
    }
    if (e.tipo === 'escanteio') {
      esc++;
      const q = E.slice(k + 1, k + 4);
      if (q.some((o) => ['gol', 'defesa', 'fora', 'bloqueio'].includes(o.tipo))) escChute++;
      if (q.some((o) => o.tipo === 'gol')) escGol++;
    }
    if (e.tipo === 'cruzamento' && E[k - 1]?.tipo !== 'escanteio') {
      cruz++;
      if (E[k + 1]?.tipo === 'gol') cruzGol++;
    }
    if (e.tipo === 'falta') {
      falt++;
      if (E[k + 1]?.tipo === 'gol') faltG++;
    }
  });
}
console.log(`${N} jogos da Série A`);
console.log('gols por 15 min (%)', por15.map((v) => f((v / gols) * 100, 1)).join('  '));

console.log(
  'tipo de gol (%)',
  Object.entries(tipos)
    .map(([k, v]) => `${k} ${f((v / gols) * 100, 1)}`)
    .join('  '),
);

for (const k of ['perdendo', 'empatando', 'ganhando'] as const) {
  console.log(
    k.padEnd(10),
    'posse',
    f((posseS[k][0] / posseS[k][1]) * 100, 1) + '%',
    ' chutes em 90 min',
    f((finS[k][0] / finS[k][1]) * 5400, 1),
  );
}

console.log(
  'pênalti por jogo',
  f(pen / N),
  'conversão',
  f((penG / pen) * 100, 1) + '%',
  '| impedimentos por jogo',
  f(imped / N, 1),
);

console.log(
  'escanteio: vira chute',
  f((escChute / esc) * 100, 1) + '%',
  'vira gol',
  f((escGol / esc) * 100, 1) + '%',
  '| cruzamento aberto vira gol',
  f((cruzGol / cruz) * 100, 1) + '%',
  `(${f(cruz / N, 1)} por jogo)`,
  '| falta vira gol direto',
  f((faltG / falt) * 100, 1) + '%',
);
console.log('roubou a bola e chutou em 15 s', f((rouboChute / roubo) * 100, 1) + '%');

// expulsão aos 60: mesma semente, com e sem
for (const l of [0, 1] as const) {
  let sem = 0,
    com = 0,
    meuS = 0,
    meuC = 0,
    delesS = 0,
    delesC = 0;

  for (let i = 0; i < N; i++) {
    for (const exp of [false, true]) {
      const m = new Motor({ ...ent(i), registrarEventos: false });
      m.comecar();
      while (m.segundos < 3600 && m.passo());
      const a = m.placarAtual;
      const X = m as unknown as {
        times: { emCampo: { vaga: { pos: string } }[] }[];
        expulsar(p: unknown, t: unknown): void;
      };
      if (exp) {
        const c = X.times[l].emCampo.filter((p) => p.vaga.pos !== 'GOL');
        X.expulsar(c[i % c.length], X.times[l]);
      }
      while (m.passo());
      const b = m.placarAtual,
        g = b[l] - a[l],
        s = b[1 - l] - a[1 - l];
      if (exp) {
        com += g - s;
        meuC += g;
        delesC += s;
      } else {
        sem += g - s;
        meuS += g;
        delesS += s;
      }
    }
  }

  console.log(
    `expulsão do ${l ? 'visitante' : 'mandante'} aos 60: saldo ${f((com - sem) / N)} gol | gols do punido ×${f(
      meuC / meuS,
    )} | do rival ×${f(delesC / delesS)}`,
  );
}

// placar forçado aos 30, sem mudar mais nada: o que cada um faz até o fim. Referência (liga nacional 2015–2022): perde por 1 ×1,10, por 2 ×1,21; ganha por 1 ×0,91, por 2 ×0,82
{
  const base = [0, 0],
    tab: Record<string, number[]> = {};

  for (const [a, b] of [
    [0, 0],
    [1, 0],
    [2, 0],
  ]) {
    for (const l of [0, 1] as const) {
      let perde = 0,
        ganha = 0,
        po = 0,
        pt = 0;
      for (let i = 0; i < N; i++) {
        const m = new Motor({ ...ent(i), registrarEventos: false });
        m.comecar();
        while (m.segundos < 1800 && m.passo());
        const X = m as unknown as { placar: [number, number] };
        X.placar = l ? [a, b] : [b, a];
        const s0 = [m.situacao(0).posseSeg, m.situacao(1).posseSeg];
        const c0 = [...X.placar];
        while (m.passo());
        const p = m.placarAtual;
        perde += p[l] - c0[l];
        ganha += p[1 - l] - c0[1 - l];
        const d = [m.situacao(0).posseSeg - s0[0], m.situacao(1).posseSeg - s0[1]];
        po += d[l];
        pt += d[0] + d[1];
      }
      const k = String(a);
      const t = (tab[k] ??= [0, 0, 0, 0]);
      t[0] += perde;
      t[1] += ganha;
      t[2] += po;
      t[3] += pt;
    }
  }
  base[0] = tab['0'][0];
  base[1] = tab['0'][1];

  for (const k of ['1', '2']) {
    console.log(
      `perdendo por ${k}: gols de quem perde ×${f(tab[k][0] / base[0])} | de quem ganha ×${f(
        tab[k][1] / base[1],
      )} | posse de quem perde ${f((tab[k][2] / tab[k][3]) * 100, 1)}%`,
    );
  }
}

// passe conforme a pressão: os 13,7% mais apertados contra o resto (StatsBomb, 12 jogos: 72,6% e 86,7%)
{
  const L: [number, boolean][] = [];

  for (let i = 0; i < 60; i++) {
    const m = new Motor(ent(i));
    m.comecar();
    const X = m as unknown as { pressao(): number };
    let q = 0,
      viv = true;
    while (viv) {
      const pr = X.pressao(),
        e = m.listaEventos.length;
      viv = m.passo();
      const n0 = m.listaEventos[e];
      if (n0 && (n0.tipo === 'passe' || n0.tipo === 'passeErrado'))
        L.push([pr, n0.tipo === 'passe']);
      q++;
    }
  }
  L.sort((a, b) => b[0] - a[0]);

  const c = Math.floor(L.length * 0.137);
  const pc = (l: [number, boolean][]) => f((l.filter((x) => x[1]).length / l.length) * 100, 1);
  console.log(
    'passe certo sob pressão',
    pc(L.slice(0, c)) + '%',
    'sem pressão',
    pc(L.slice(c)) + '%',
  );
}
