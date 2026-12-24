/** Inteligência com a bola: o mesmo jogador comum, bom e craque, e cada estilo; triângulos em volta da bola e linhas do bloco. Uso: npx tsx src/laboratorio/criacao.ts jogadores|triangulos [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { Caracteristica } from '../nucleo/entidades/caracteristicas';
import type { Jogador, Posicao, Tatica } from '../nucleo/entidades/tipos';
import { recentrar } from '../nucleo/gerador/jogador';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);
const med = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
const pc = (l: boolean[]) => (l.length ? (l.filter(Boolean).length / l.length) * 100 : NaN);
const f = (v: number, c = 1) => (Number.isFinite(v) ? v.toFixed(c) : '–').padStart(8);
const N = Number(process.argv[3] ?? 3);
type Olha = (cena: Cena, k: number, alvo: string) => void;

function jogar(
  n: number,
  t: Partial<Tatica>,
  muda: ((x: Jogador) => Jogador) | null,
  pos: Posicao,
  olha: Olha,
) {
  const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n);
  const ts = [{ ...taticaPadrao(), formacao: '4-3-3', ...t }, taticaPadrao()] as Tatica[];
  let alvo = '';

  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(ts[l]);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((x) => {
          const eh = l === 0 && muda && g[x.vaga].pos === pos;
          if (eh) alvo += x.jogador.id + ' ';
          return { jogador: eh ? muda!(x.jogador) : x.jogador, vaga: g[x.vaga], i: x.vaga };
        }),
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

  for (let k = 0; !fim && k < 27000; k++) {
    cena.passo(1 / 30);
    c.passo(1 / 30);
    if (!(cena as unknown as { parada: number }).parada) olha(cena, k, alvo);
  }
}

if (process.argv[2] === 'jogadores') {
  console.log(
    ''.padEnd(22),
    '  passes  frente%  metros+  quebra%  nas cost.  segura s  de 1ª%   perde%   metros',
  );

  const uma = (nome: string, pos: Posicao, muda: (x: Jogador) => Jogador) => {
    const fr: boolean[] = [];
    const me: number[] = [];
    const qu: boolean[] = [];
    const co: boolean[] = [];
    const se: number[] = [];
    const pe: boolean[] = [];
    const di: number[] = [];
    let passes = 0;
    for (let n = 0; n < N; n++) {
      let solta = 0,
        desde = -1,
        dono = '',
        px = 0,
        py = 0,
        linhas = 0;
      jogar(n, {}, muda, pos, (cena, k, alvo) => {
        const d = cena.dono;
        if (d && d.id !== dono) {
          if (dono && alvo.includes(dono)) {
            const certo = d.lado === 0;
            pe.push(!certo);
            se.push((solta - desde) / 30);
            if (certo) {
              passes++;
              const g = d.x - px;
              fr.push(g > 3);
              me.push(Math.max(0, g));
              di.push(Math.hypot(g, d.y - py));
              const atras = cena.agentes.filter(
                (o) => o.lado === 1 && o.vaga.pos !== 'GOL' && o.x > d.x + 0.5,
              ).length;
              qu.push(linhas - atras >= 3);
              co.push(atras <= 2 && d.x > 60);
            }
          }
          dono = d.id;
          desde = k;
        }
        if (d && alvo.includes(d.id)) {
          solta = k;
          px = d.x;
          py = d.y;
          linhas = cena.agentes.filter(
            (o) => o.lado === 1 && o.vaga.pos !== 'GOL' && o.x > px + 0.5,
          ).length;
        }
      });
    }
    console.log(
      nome.padEnd(22),
      f(passes / N),
      f(pc(fr)),
      f(med(me)),
      f(pc(qu)),
      f(pc(co)),
      f(med(se), 2),
      f(pc(se.map((x) => x < 0.45))),
      f(pc(pe)),
      f(med(di)),
    );
  };

  const nivel =
    (g: number, pos: Posicao) =>
    (x: Jogador): Jogador => {
      const y = structuredClone(x);
      recentrar(y.atr, pos, g);
      y.caracteristicas = [];
      return y;
    };

  for (const pos of ['VOL', 'MC', 'PD'] as Posicao[]) {
    for (const g of [58, 72, 86]) {
      uma(`${pos} ${g}`, pos, nivel(g, pos));
    }
  }

  for (const c of ['garcom', 'cadenciador', 'driblador', 'armadorRecuado'] as Caracteristica[]) {
    uma(`MC 76 ${c}`, 'MC', (x) => {
      const y = nivel(76, 'MC')(x);
      y.caracteristicas = [c];
      return y;
    });
  }
} else {
  console.log(
    ''.padEnd(14),
    ' 2 apoios%  triâng.%  abertos%  ângulo  dura s  tabela/j  3º homem/j  def–meio  meio–ata  junto%  lado m/s',
  );

  for (const [nome, t] of [
    ['equilibrado', {}],
    ['posse', { estilo: 'posse' }],
    ['pontas', { estilo: 'pontas' }],
    ['direto', { estilo: 'direto' }],
    ['contra', { estilo: 'contra' }],
  ] as [string, Partial<Tatica>][]) {
    const ap: boolean[] = [];
    const tr: boolean[] = [];
    const ab: number[] = [];
    const an: number[] = [];
    const du: number[] = [];
    const dm: number[] = [];
    const ma: number[] = [];
    const ju: number[] = [];
    const la: number[] = [];
    let tab = 0,
      ter = 0;
    for (let n = 0; n < N; n++) {
      let ult: { id: string; t: number; x: number }[] = [];
      let par = '';
      let desde = 0;
      jogar(n, t, null, 'MC', (cena, k) => {
        const d = cena.dono;
        if (d && ult.at(-1)?.id !== d.id) {
          if (d.lado === 0) {
            ult.push({ id: d.id, t: k / 30, x: d.x });
            const u = ult.slice(-3);
            if (u.length === 3 && u[2].t - u[0].t < 4.5) {
              if (u[0].id === u[2].id && u[2].x > u[0].x + 2) {
                tab++;
              } else if (
                new Set(u.map((x) => x.id)).size === 3 &&
                u[1].t - u[0].t < 3 &&
                u[2].x > u[1].x + 1 &&
                u[2].t - u[1].t < 2
              ) {
                ter++;
              }
            }
          } else {
            ult = [];
          }
        }
        if (k % 6) return;
        const eu = cena.agentes.filter((a) => a.lado === 0 && a.vaga.pos !== 'GOL');
        if (d && d.lado === 0 && d.vaga.pos !== 'GOL') {
          const s = eu
            .filter((a) => a !== d)
            .map((a) => ({ a, g: Math.hypot(a.x - d.x, a.y - d.y) }))
            .filter((x) => x.g > 4.5 && x.g < 17)
            .sort((a, b) => a.g - b.g);
          ap.push(s.length >= 2);
          let m: [(typeof s)[0], (typeof s)[0]] | null = null,
            q = 0;
          for (let a = 0; a < s.length; a++) {
            for (let b = a + 1; b < s.length; b++) {
              const [p, r] = [s[a], s[b]];
              let w = Math.abs(
                Math.atan2(p.a.y - d.y, p.a.x - d.x) - Math.atan2(r.a.y - d.y, r.a.x - d.x),
              );
              if (w > Math.PI) w = 2 * Math.PI - w;
              const o = (w * 180) / Math.PI;
              const boa = o > 38 && o < 125 ? 1 - Math.abs(o - 75) / 90 : 0;
              if (boa > q) {
                q = boa;
                m = [p, r];
              }
            }
          }
          tr.push(!!m);
          if (m) {
            let w = Math.abs(
              Math.atan2(m[0].a.y - d.y, m[0].a.x - d.x) -
                Math.atan2(m[1].a.y - d.y, m[1].a.x - d.x),
            );
            if (w > Math.PI) w = 2 * Math.PI - w;
            an.push((w * 180) / Math.PI);
            const livre = (p: { x: number; y: number }) =>
              !cena.agentes.some((o) => {
                if (o.lado === 0) return false;
                const vx = p.x - d.x;
                const vy = p.y - d.y;
                const L = vx * vx + vy * vy;
                const z = Math.max(0, Math.min(1, ((o.x - d.x) * vx + (o.y - d.y) * vy) / L));
                return z > 0.1 && Math.hypot(o.x - d.x - vx * z, o.y - d.y - vy * z) < 1.6;
              });
            ab.push((Number(livre(m[0].a)) + Number(livre(m[1].a))) * 50);
            const id = [d.id, m[0].a.id, m[1].a.id].sort().join();
            if (id !== par) {
              if (par) du.push((k - desde) / 30);
              par = id;
              desde = k;
            }
          }
        }
        const b = eu.filter((a) => ['LD', 'LE', 'ZAG'].includes(a.vaga.pos));
        const c = eu.filter((a) => ['VOL', 'MC', 'MEI'].includes(a.vaga.pos));
        const e = eu.filter((a) => ['PD', 'PE', 'ATA'].includes(a.vaga.pos));
        if (cena.posse === 1 && b.length && c.length && e.length) {
          dm.push(med(c.map((a) => a.x)) - med(b.map((a) => a.x)));
          ma.push(med(e.map((a) => a.x)) - med(c.map((a) => a.x)));
          const w = eu
            .filter((a) => Math.hypot(a.vx, a.vy) > 0.6)
            .map((a) => {
              const s = Math.hypot(a.vx, a.vy);
              return [a.vx / s, a.vy / s];
            });
          if (w.length > 4)
            ju.push(Math.hypot(med(w.map((x) => x[0])), med(w.map((x) => x[1]))) * 100);
          la.push(Math.abs(med(eu.map((a) => a.vy))));
        }
      });
    }
    console.log(
      nome.padEnd(14),
      f(pc(ap)),
      f(pc(tr)),
      f(med(ab)),
      f(med(an)),
      f(med(du), 2),
      f(tab / N),
      f(ter / N),
      f(med(dm)),
      f(med(ma)),
      f(med(ju)),
      f(med(la), 2),
    );
  }
}
