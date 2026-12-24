/** Bola que muda de lugar sozinha com o jogo rolando: conta por tipo de lance, em jogo corrido. Uso: npx tsx src/laboratorio/saltos.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 12);
const H = 1 / 30;
const jogo = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);

const clubes = Object.values(jogo.estado.clubes).filter((c) => c.reputacao > 72);
const conta = new Map<string, number[]>();
const exemplos: string[] = [];
let tela = 0,
  cantos = 0,
  chutes = 0;

for (let n = 0; n < N; n++) {
  const v = criarAmistoso(
    jogo,
    clubes[(n * 3 + 1) % clubes.length].id,
    clubes[(n * 7 + 4) % clubes.length].id,
    null,
    n,
  );
  let fim = false,
    lance = '';

  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(v.entradas[l].tatica);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })),
        tatica: () => v.entradas[l].tatica,
      };
    }),
  );

  const c = new Condutor(v, cena, {
    corrido: () => true,
    pulo() {},
    penalti() {
      v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
    },
    momento: (e) =>
      ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
      (e.xg ?? 0) > 0.05,
    registrar(e, mudo) {
      if (!mudo) {
        lance = e.tipo;
        if (e.tipo === 'escanteio') cantos++;
        if (['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo)) chutes++;
      }
      if (e.tipo === 'fim') fim = true;
    },
  });
  cena.aoSom = (s) => {
    if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
  };
  let b = { ...cena.bola };

  for (let k = 0; !fim && k < 30 * 1500; k++) {
    cena.passo(H);
    c.passo(H);
    tela += H;
    const g = Math.hypot(cena.bola.x - b.x, cena.bola.y - b.y);
    const dentro = b.x > -0.2 && b.x < 105.2 && b.y > -0.2 && b.y < 68.2;
    if (g > 7 && dentro && cena.corte < 0.5) {
      (conta.get(lance) ?? conta.set(lance, []).get(lance)!).push(g);
      if (exemplos.length < 8) {
        exemplos.push(
          `jogo ${n} ${Math.floor(c.relogio / 60)}' ${lance}: ${g.toFixed(0)} m, de ${b.x.toFixed(0)},${b.y.toFixed(
            0,
          )} para ${cena.bola.x.toFixed(0)},${cena.bola.y.toFixed(0)}`,
        );
      }
    }
    b = { ...cena.bola };
  }
}

console.log(
  `${N} jogos, ${(tela / 60 / N).toFixed(1)} min de tela, ${(cantos / N).toFixed(1)} escanteios e ${(
    chutes / N
  ).toFixed(1)} chutes vistos por jogo`,
);

for (const [k, l] of conta) {
  console.log(
    `${k.padEnd(12)} ${(l.length / N).toFixed(2)} por jogo, média ${(
      l.reduce((a, x) => a + x, 0) / l.length
    ).toFixed(0)} m`,
  );
}
console.log(exemplos.join('\n') || 'nenhum salto');
