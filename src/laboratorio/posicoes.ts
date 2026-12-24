/** Posicionamentos que um torcedor estranharia: fora do setor, lado trocado, dois no mesmo lugar, corredor vazio, impedido parado, zaga aberta. Uso: npx tsx src/laboratorio/posicoes.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);
const C = new Map<string, { n: number; ex: string[] }>();
let quadros = 0;

const nota = (k: string, sim: boolean, ex: string) => {
  const c = C.get(k) ?? C.set(k, { n: 0, ex: [] }).get(k)!;
  if (!sim) return;
  c.n++;
  if (c.ex.length < 4 && (c.n === 1 || c.n % 97 === 0)) c.ex.push(ex);
};

for (let n = 0; n < Number(process.argv[2] ?? 3); n++) {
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
  const X = cena as unknown as { parada: number; desdePerda: number; pressiona: unknown };

  for (let k = 0; !fim && k < 27000; k++) {
    cena.passo(1 / 30);
    c.passo(1 / 30);
    if (k % 15 || X.parada) continue;
    quadros++;
    const firme = X.desdePerda > 4;
    for (const l of [0, 1] as const) {
      const m = (x: number) => (l ? 105 - x : x);
      const w = (y: number) => (l ? 68 - y : y);
      const t = cena.agentes.filter((a) => a.lado === l && a.vaga.pos !== 'GOL');
      const b = m(cena.bola.x);
      const ata = cena.posse === l;
      const onde = (a: { x: number; y: number; vaga: { pos: string } }) =>
        `jogo ${n} ${(k / 30).toFixed(0)}s ${ata ? 'ataque' : 'defesa'} ${a.vaga.pos} ${m(a.x).toFixed(0)},${w(
          a.y,
        ).toFixed(0)} bola ${b.toFixed(0)},${w(cena.bola.y).toFixed(0)}`;
      for (const a of t) {
        const lad = (a.vaga.y - 3.5) * 1,
          y = w(a.y) - 34,
          p = a.vaga.pos;
        const rel = cena.agentes.find((o) => o === a)!;
        if (firme && Math.abs(lad) > 2) {
          nota(
            'lateral ou ponta do outro lado do campo',
            Math.sign(y) !== Math.sign(lad) && Math.abs(y) > 12,
            onde(a),
          );
        }
        if (p === 'ZAG') {
          nota('zagueiro no ataque com bola rolando', m(a.x) > 78, onde(a));
          nota('zagueiro na linha lateral', Math.abs(y) > 28 && a !== cena.dono && firme, onde(a));
        }
        if (p === 'ATA') {
          nota(
            'centroavante atrás do próprio meio, com a posse',
            ata && firme && m(a.x) < Math.min(35, b - 12),
            onde(a),
          );
        }
        const od = cena.agentes
          .filter((o) => o.lado !== l)
          .map((o) => m(o.x))
          .sort((x, y) => y - x)[1];
        if (ata && a !== cena.dono) {
          nota(
            'parado em impedimento',
            m(a.x) > Math.max(od, b, 52.5) + 2 && Math.hypot(a.vx, a.vy) < 1.5,
            onde(a),
          );
        }
        for (const o of t) {
          if (o.num > a.num) {
            nota(
              'dois do mesmo time a menos de 2,5 m',
              Math.hypot(o.x - rel.x, o.y - rel.y) < 2.5,
              `${onde(a)} e ${o.vaga.pos}`,
            );
          }
        }
      }
      if (firme && ata && b > 45) {
        const ys = t.map((a) => w(a.y));
        nota(
          'ataque sem ninguém aberto de um lado',
          Math.min(...ys) > 17 || Math.max(...ys) < 51,
          onde(t[0]),
        );
        nota(
          'três ou mais empilhados na mesma faixa',
          [0, 1, 2, 3, 4].some(
            (f) =>
              t.filter((a) => w(a.y) >= f * 13.6 && w(a.y) < (f + 1) * 13.6 && m(a.x) > b - 5)
                .length > 3,
          ),
          onde(t[0]),
        );
        nota(
          'ninguém na área com a bola na ponta perto da linha',
          b > 88 &&
            Math.abs(w(cena.bola.y) - 34) > 16 &&
            t.filter((a) => m(a.x) > 86 && Math.abs(w(a.y) - 34) < 18).length < 2,
          onde(t[0]),
        );
      }
      if (firme && !ata) {
        const z = t.filter((a) => a.vaga.pos === 'ZAG');
        if (z.length === 2) {
          nota('zagueiros separados mais de 20 m', Math.abs(z[0].y - z[1].y) > 20, onde(z[0]));
        }
        nota(
          'menos de 4 atrás da bola perto da área',
          b < 32 && t.filter((a) => m(a.x) < b + 1).length < 4,
          onde(t[0]),
        );
      }
    }
  }
}
console.log(`${quadros} instantes (dois por segundo)`);

for (const [k, v] of [...C].sort((a, b) => b[1].n - a[1].n)) {
  console.log(
    k.padEnd(52),
    String(v.n).padStart(6),
    ` ${((v.n / quadros) * 100).toFixed(1)}% dos instantes`,
  );

  for (const e of v.ex.slice(0, 3)) {
    console.log('     ', e);
  }
}
