/** Saídas de bola (início, segundo tempo, depois do gol), posse da tela contra a do motor, toques e triângulos. Uso: npx tsx src/laboratorio/reinicios.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { EstiloDeJogo, Tatica } from '../nucleo/entidades/tipos';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);
const N = Number(process.argv[2] ?? 5);
const med = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const f = (v: number) => v.toFixed(1);
let feitas = 0;
const saidas: string[] = [],
  erros: string[] = [];

console.log(
  'estilo        posse tela / motor   toques por posse   posses com triângulo %   passes seguidos (média, p90)',
);

for (let n = 0; n < N; n++) {
  const est = (['equilibrado', 'posse', 'contra', 'pontas', 'direto'] as EstiloDeJogo[])[n % 5];
  const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n);
  v.motor.mudarTatica(0, { estilo: est });
  const ts = [
    { ...v.entradas[0].tatica, estilo: est },
    v.entradas[1].tatica ?? taticaPadrao(),
  ] as Tatica[];

  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(v.entradas[l].tatica);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })),
        tatica: () => ts[l],
      };
    }),
  );
  let fim = false,
    ultimo = '',
    golDe: 0 | 1 | null = null;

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
      ultimo = e.tipo;
      if (e.tipo === 'gol') golDe = e.lado;
      if (e.tipo === 'fim') fim = true;
    },
  });
  cena.aoSom = (s) => {
    if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
  };

  const X = cena as unknown as {
    parada: number;
    voo: { x1: number; x0: number } | null;
    recebe: { lado: number; vaga: { pos: string } } | null;
  };

  let caso: { tipo: string; lado: number; t: number } | null = { tipo: 'início', lado: 0, t: 0 };
  let primeira = 0;
  let primeiraVez = true;
  let t = 0;
  const orig = cena.saida.bind(cena);

  cena.saida = (l, r) => {
    orig(l, r);
    const tipo =
      !r && primeiraVez
        ? 'início'
        : !r
          ? 'segundo tempo'
          : ultimo === 'gol'
            ? 'depois do gol'
            : ultimo === 'intervalo'
              ? 'segundo tempo'
              : `outro (${ultimo})`;
    if (tipo === 'início') {
      primeira = l;
      primeiraVez = false;
    }
    if (tipo === 'depois do gol' && golDe === l) erros.push(`jogo ${n}: saiu com quem fez o gol`);
    if (tipo === 'segundo tempo' && l === primeira)
      erros.push(`jogo ${n}: mesmo time saiu nos dois tempos`);
    if (caso) erros.push(`jogo ${n} ${caso.tipo}: ninguém tocou a bola`);
    feitas++;
    caso = { tipo, lado: l, t: 0 };
  };

  const tempo = [0, 0];
  const toques: number[] = [];
  const tri: boolean[] = [];
  const seq: number[] = [];

  let dono: string | null = null;
  let lado = -1;
  let passes = 0;
  let ult: string[] = [];
  let teve = false;

  for (let k = 0; !fim && k < 27000; k++) {
    cena.passo(1 / 30);
    c.passo(1 / 30);
    t += 1 / 30;
    if (caso) {
      caso.t += 1 / 30;
      if (caso.t > 4.5) {
        erros.push(`jogo ${n} ${caso.tipo}: 4,5 s sem tocar a bola`);
        caso = null;
        continue;
      }
      if (X.voo) {
        const riv = cena.agentes.filter((a) => a.lado !== caso!.lado);
        const foraDoCampo = cena.agentes.filter(
          (a) => (a.lado === 0 ? a.x : 105 - a.x) > 54 && Math.hypot(a.x - 52.5, a.y - 34) > 2,
        );
        const perto = Math.min(...riv.map((a) => Math.hypot(a.x - 52.5, a.y - 34)));
        const rec = X.recebe;
        const dir = caso.lado === 0 ? 1 : -1;
        saidas.push(
          `${caso.tipo.padEnd(16)} toca após ${f(caso.t)} s, ${
            (X.voo.x1 - X.voo.x0) * dir < 0 ? 'para trás' : 'para a frente'
          } ${f(Math.abs(X.voo.x1 - X.voo.x0))} m, para ${rec?.vaga.pos ?? '?'}; rival mais perto a ${f(
            perto,
          )} m; fora do próprio campo: ${foraDoCampo.length}`,
        );
        if (perto < 9)
          erros.push(`jogo ${n} ${caso.tipo}: rival dentro do círculo (${f(perto)} m)`);
        if (foraDoCampo.length) {
          erros.push(
            `jogo ${n} ${caso.tipo}: ${foraDoCampo.map((a) => a.vaga.pos).join(',')} no campo do rival`,
          );
        }
        if (rec && rec.lado !== caso.lado) erros.push(`jogo ${n} ${caso.tipo}: tocou para o rival`);
        caso = null;
      }
    }
    if (X.parada) {
      dono = null;
      continue;
    }
    tempo[cena.posse] += 1 / 30;
    const d = cena.dono;
    if (!d || d.id === dono) continue;
    if (d.lado === lado) {
      passes++;
      ult.push(d.id);
      if (new Set(ult.slice(-3)).size === 3) {
        const a = ult
          .slice(-3)
          .map((i) => cena.agente(i)!)
          .filter(Boolean);
        if (a.length === 3) {
          const L = [0, 1, 2].map((q) =>
            Math.hypot(a[q].x - a[(q + 1) % 3].x, a[q].y - a[(q + 1) % 3].y),
          );
          if (Math.max(...L) < 27 && Math.min(...L) > 4) teve = true;
        }
      }
    } else {
      if (lado === 0) {
        seq.push(passes);
        if (passes >= 2) tri.push(teve);
        toques.push(passes + 1);
      }
      lado = d.lado;
      passes = 0;
      ult = [d.id];
      teve = false;
    }
    dono = d.id;
  }
  const m = [v.motor.situacao(0).posseSeg, v.motor.situacao(1).posseSeg];
  seq.sort((a, b) => a - b);

  console.log(
    est.padEnd(14),
    `${f((tempo[0] / (tempo[0] + tempo[1])) * 100)}% / ${f((m[0] / (m[0] + m[1])) * 100)}%`.padEnd(
      20,
    ),
    f(med(toques)).padStart(8),
    `${f((tri.filter(Boolean).length / (tri.length || 1)) * 100)}`.padStart(20),
    `${f(med(seq))}, ${seq[Math.floor(seq.length * 0.9)]}`.padStart(24),
  );
}
console.log(`\n${feitas} saídas, ${saidas.length} tocadas`);
saidas.forEach((s) => console.log(s));
console.log(erros.length ? `\nERROS\n${erros.join('\n')}` : '\nnenhum erro nas saídas');
