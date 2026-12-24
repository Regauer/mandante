/** Referências de passe, posse e perda tiradas de partidas abertas do StatsBomb (fora do projeto). Uso: npx tsx src/laboratorio/statsbomb.ts <pasta com ev_*.json> */
import fs from 'node:fs';
import path from 'node:path';

interface Ev {
  index: number;
  period: number;
  timestamp: string;
  type: { name: string };
  possession: number;
  possession_team: { name: string };
  team: { name: string };
  player?: { id: number };
  position?: { name: string };
  location?: [number, number];
  duration?: number;
  under_pressure?: boolean;

  pass?: {
    length: number;
    angle: number;
    end_location: [number, number];
    recipient?: { id: number };
    outcome?: { name: string };
    height: { name: string };
    type?: { name: string };
    switch?: boolean;
    cross?: boolean;
    body_part?: { name: string };
    through_ball?: boolean;
  };
  carry?: { end_location: [number, number] };
  dribble?: { outcome: { name: string } };

  shot?: {
    statsbomb_xg: number;
    outcome: { name: string };
    first_time?: boolean;
    body_part: { name: string };
    type: { name: string };
  };
  interception?: { outcome: { name: string } };
  ball_receipt?: { outcome?: { name: string } };
}

const pasta = process.argv[2];
const arq = fs.readdirSync(pasta).filter((f) => f.startsWith('ev_'));
const X = 105 / 120;
const Y = 68 / 80;
const q = (l: number[], p: number) =>
  [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)] ?? NaN;
const pc = (l: boolean[]) => (l.filter(Boolean).length / (l.length || 1)) * 100;
const med = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1);

const R: Record<string, number[]> = {};
const B: Record<string, boolean[]> = {};
const n = (k: string, v: number) => (R[k] ??= []).push(v);
const b = (k: string, v: boolean) => (B[k] ??= []).push(v);
const fim: Record<string, number> = {};
let perdas = 0;

for (const f of arq) {
  const E = (JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8')) as Ev[]).filter(
    (e) => e.period <= 2,
  );
  const t = (e: Ev) => {
    const [h, m, s] = e.timestamp.split(':').map(Number);
    return h * 3600 + m * 60 + s;
  };
  const posses = new Map<number, Ev[]>();
  let ant: Ev | null = null,
    passes = 0;

  for (const e of E) {
    (posses.get(e.possession) ?? posses.set(e.possession, []).get(e.possession)!).push(e);
    if (e.type.name === 'Pass' && e.pass && e.location) {
      passes++;
      const bp = ['Corner', 'Free Kick', 'Goal Kick', 'Throw-in', 'Kick Off'].includes(
        e.pass.type?.name ?? '',
      );
      b('passe em bola parada', bp);
      if (bp) {
        ant = null;
        continue;
      }
      const dx = (e.pass.end_location[0] - e.location[0]) * X;
      const dy = (e.pass.end_location[1] - e.location[1]) * Y;
      const g = Math.hypot(dx, dy);
      const certo = !e.pass.outcome;
      const casa = e.location[0] * X;
      b('passe certo', certo);
      b(`certo ${e.under_pressure ? 'sob pressão' : 'sem pressão'}`, certo);
      b('passe sob pressão', !!e.under_pressure);
      if (certo) {
        n('metros do passe certo', g);
        b('até 6 m', g < 6);
        b('até 10 m', g < 10);
        b('mais de 25 m', g > 25);
        b('mais de 20 m de lado', Math.abs(dy) > 20);
        b(
          casa < 40
            ? 'para trás, defesa (<40 m)'
            : casa < 70
              ? 'para trás, meio'
              : 'para trás, ataque (>70 m)',
          dx < -2,
        );
        n('metros ganhos', dx);
        if (ant && ant.player?.id === e.pass.recipient?.id && ant.possession === e.possession) {
          b('devolve para quem passou', true);
        } else if (ant && ant.possession === e.possession) b('devolve para quem passou', false);
        ant = e;
      } else {
        n('metros do passe errado', g);
        b('errado alto', e.pass.height.name === 'High Pass');
      }
      b('passe alto', e.pass.height.name === 'High Pass');
      b('em profundidade', !!e.pass.through_ball);
    }
    if (e.type.name === 'Carry' && e.location && e.carry) {
      n('segundos com a bola', e.duration ?? 0);
      n(
        'metros conduzidos',
        Math.hypot(
          (e.carry.end_location[0] - e.location[0]) * X,
          (e.carry.end_location[1] - e.location[1]) * Y,
        ),
      );
    }
    if (e.type.name === 'Dribble') {
      b('drible certo', e.dribble!.outcome.name === 'Complete');
    }
    if (e.type.name === 'Shot' && e.shot && e.shot.type.name === 'Open Play') {
      b('chute de primeira', !!e.shot.first_time);
      b('chute de cabeça', e.shot.body_part.name === 'Head');
      n('metros do chute', Math.hypot((120 - e.location![0]) * X, (40 - e.location![1]) * Y));
    }
  }
  n('passes por time', passes / 2);

  for (const l of posses.values()) {
    const meu = l[0].possession_team.name;
    const ps = l.filter((e) => e.type.name === 'Pass' && e.team.name === meu);
    if (!ps.length) continue;
    n('passes por posse', ps.length);
    n('segundos por posse', t(l.at(-1)!) - t(l[0]));
    b(
      'posse com chute',
      l.some((e) => e.type.name === 'Shot'),
    );
    perdas++;
    const u = [...l]
      .reverse()
      .find(
        (e) =>
          e.team.name === meu &&
          [
            'Pass',
            'Dispossessed',
            'Miscontrol',
            'Dribble',
            'Shot',
            'Foul Won',
            'Offside',
            'Clearance',
          ].includes(e.type.name),
      );
    const k = !u
      ? 'outro'
      : u.type.name === 'Pass'
        ? u.pass!.outcome?.name === 'Out'
          ? 'passe para fora'
          : u.pass!.outcome
            ? u.under_pressure
              ? 'passe errado apertado'
              : 'passe errado livre'
            : 'outro'
        : u.type.name === 'Dribble'
          ? 'drible perdido'
          : (
              {
                Dispossessed: 'desarmado',
                Miscontrol: 'domínio errado',
                Shot: 'chute',
                'Foul Won': 'falta sofrida',
                Offside: 'impedimento',
                Clearance: 'chutão',
              } as Record<string, string>
            )[u.type.name];
    fim[k] = (fim[k] ?? 0) + 1;
  }
}
console.log(`${arq.length} partidas. Fonte: StatsBomb Open Data`);

for (const k of Object.keys(R).sort()) {
  console.log(
    k.padEnd(28),
    'média',
    med(R[k]).toFixed(1).padStart(6),
    ' p25',
    q(R[k], 0.25).toFixed(1).padStart(6),
    ' mediana',
    q(R[k], 0.5).toFixed(1).padStart(6),
    ' p75',
    q(R[k], 0.75).toFixed(1).padStart(6),
    ' p90',
    q(R[k], 0.9).toFixed(1).padStart(6),
  );
}

for (const k of Object.keys(B).sort()) {
  console.log(k.padEnd(32), pc(B[k]).toFixed(1).padStart(6), '%');
}

console.log(
  'como a posse acaba:',
  Object.entries(fim)
    .sort((a, c) => c[1] - a[1])
    .map(([k, v]) => `${k} ${((v / perdas) * 100).toFixed(0)}%`)
    .join(', '),
);
