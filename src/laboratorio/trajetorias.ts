/** Laboratório de trajetórias: quanto um jogador cresce em quatro anos jogando muito bem, normal, mal ou no banco. Uso: npx tsx src/laboratorio/trajetorias.ts */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarRng } from '../nucleo/aleatoriedade/rng';
import { ajustarPotencial, aplicarFase, evoluirMensal } from '../nucleo/desenvolvimento/evolucao';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import { recentrar } from '../nucleo/gerador/jogador';
import { lerPacote } from './pacote';

const jogo = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2],
);
const base = Object.values(jogo.estado.jogadores).filter((j) =>
  ['MC', 'PD', 'ZAG', 'ATA', 'VOL'].includes(j.posicao),
);

const CASOS: [string, number, number, number][] = [
  ['joia da base', 18, 60, 87],
  ['bom garoto', 19, 60, 74],
  ['garoto comum', 20, 58, 66],
  ['titular jovem', 23, 68, 74],
  ['sem fama', 23, 64, 67],
  ['auge', 27, 72, 74],
  ['veterano', 32, 74, 74],
];

const RITMOS: [string, number, number][] = [
  ['brilhando', 4, 7.4],
  ['bem', 4, 7.05],
  ['normal', 3, 6.7],
  ['mal', 3, 6.2],
  ['no banco', 0, 0],
];
console.log('GER depois de 1, 2 e 4 anos (média de 60 jogadores)');
console.log(''.padEnd(34), RITMOS.map((r) => r[0].padStart(14)).join(''));

for (const [nome, idade, ger, pot] of CASOS) {
  console.log(
    `${nome} ${idade}a ${ger}/${pot}`.padEnd(34),
    RITMOS.map(([, jogos, nota]) => {
      const s = [0, 0, 0];
      for (let n = 0; n < 60; n++) {
        const rng = criarRng(n * 7 + 1);
        const j: Jogador = structuredClone(base[(n * 37) % base.length]);
        recentrar(j.atr, j.posicao, ger);
        j.ocultos.potencial = pot;
        delete j.potBase;
        j.pers.profissionalismo = 60;
        j.ocultos.consistencia = 60;
        j.secundarias = {};
        delete j.plano;
        for (let m = 0; m < 48; m++) {
          const i = idade + Math.floor(m / 12);
          const t = m % 12 < 10 ? jogos : 0;
          const q = t ? nota + rng.range(-0.35, 0.35) : 0;
          evoluirMensal(rng, j, i, 65, t * 85, q);
          aplicarFase(rng, j, i, t, q);
          ajustarPotencial(
            rng,
            j,
            i,
            t,
            q,
            t && ['ATA', 'PD'].includes(j.posicao) && nota > 7 ? 2 : 0,
            overall(j),
          );
          if (m === 11) s[0] += overall(j);
          if (m === 23) s[1] += overall(j);
        }
        s[2] += overall(j);
      }
      return s
        .map((x) => Math.round(x / 60))
        .join('/')
        .padStart(14);
    }).join(''),
  );
}
