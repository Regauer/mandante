/**
 * Simulação estatística rápida (sem lance a lance), para partidas que ninguém assiste: jogos entre clubes estrangeiros.
 * Devolve o mesmo formato do motor completo para que estatísticas, artilharia, cansaço e lesões funcionem igual.
 * Determinística pela semente. Núcleo puro.
 */
import { clamp, criarRng } from '../aleatoriedade/rng';
import { overall } from '../entidades/overall';
import type { EstatTime, GolPartida, Jogador, Posicao } from '../entidades/tipos';
import { type Condicoes, efeitoDasCondicoes } from './condicoes';
import { forcaDaZebra } from './zebra';
import type { ParticipacaoJogador, ResultadoPartida, TimeEntrada } from './motor';

const PESO_GOL: Record<Posicao, number> = {
  GOL: 0,
  ZAG: 0.35,
  LD: 0.4,
  LE: 0.4,
  VOL: 0.7,
  MC: 1.4,
  MEI: 2.6,
  PD: 2.9,
  PE: 2.9,
  ATA: 3.4,
};

function forca(t: TimeEntrada): number {
  const l = t.titulares.map(
    (x) => overall(x.jogador) * (0.8 + 0.2 * clamp(x.jogador.condicao / 100, 0, 1)),
  );
  return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
}

/** Time ofensivo abre o jogo (para os dois lados); time fechado trava. */
const abertura = (t: TimeEntrada) =>
  t.tatica.mentalidade === 'ofensiva' ? 1.08 : t.tatica.mentalidade === 'defensiva' ? 0.9 : 1;

function poisson(lambda: number, u: () => number): number {
  const L = Math.exp(-lambda);
  let k = 0,
    p = 1;

  do {
    k++;
    p *= u();
  } while (p > L && k < 12);
  return k - 1;
}

export function simularRapido(
  mandante: TimeEntrada,
  visitante: TimeEntrada,
  semente: number,
  neutro = false,
  condicoes?: Condicoes,
): ResultadoPartida {
  const rng = criarRng(semente);
  const u = () => rng.range(0, 1);

  // aqui só pesam a altitude e o cansaço da viagem
  const amb = condicoes ? efeitoDasCondicoes(condicoes) : null;

  const fm = forca(mandante) + (amb?.time[0].bonus ?? 0);
  const fv = forca(visitante) + (amb ? amb.time[1].bonus - amb.time[1].folego * 0.1 : 0);
  const casa = neutro ? 1 : 1.12;
  const ab = abertura(mandante) * abertura(visitante);

  // diferença grande pesa menos conforme a tática, o mando, a moral, o cansaço e o dia (zebra.ts)
  const bruta = fm - fv;
  const menorEmCasa = bruta < 0;
  const excesso = Math.max(0, Math.abs(bruta) - 7);

  const d =
    Math.sign(bruta) *
    (Math.abs(bruta) -
      excesso *
        forcaDaZebra(
          menorEmCasa ? mandante : visitante,
          menorEmCasa ? visitante : mandante,
          menorEmCasa && !neutro,
          u() * 2 - 1,
        ));
  const lm = clamp(1.3 * Math.exp(d / 16.4) * casa * ab, 0.2, 4.2);
  const lv = clamp(((1.3 * Math.exp(-d / 16.4)) / casa) * ab, 0.15, 4);
  const placar: [number, number] = [poisson(lm, u), poisson(lv, u)];
  const gols: GolPartida[] = [];
  const parts: ParticipacaoJogador[] = [];
  const times = [mandante, visitante];

  for (const lado of [0, 1] as const) {
    const t = times[lado];
    const marcou = new Map<string, number>();
    const assist = new Map<string, number>();
    for (let g = 0; g < placar[lado]; g++) {
      const autor = rng.weighted(
        t.titulares,
        (x) => PESO_GOL[x.jogador.posicao] * (0.5 + x.jogador.atr.finalizacao / 100) + 0.01,
      ).jogador;
      const outros = t.titulares.filter((x) => x.jogador.id !== autor.id);
      const garcom =
        rng.chance(0.72) && outros.length
          ? rng.weighted(
              outros,
              (x) => (PESO_GOL[x.jogador.posicao] + 1) * (0.5 + x.jogador.atr.passe / 100),
            ).jogador
          : null;
      marcou.set(autor.id, (marcou.get(autor.id) ?? 0) + 1);
      if (garcom) assist.set(garcom.id, (assist.get(garcom.id) ?? 0) + 1);
      gols.push({
        minuto: rng.int(1, 90),
        clubeId: t.clubeId,
        jogadorId: autor.id,
        assistenciaId: garcom?.id ?? null,
        tipo: rng.chance(0.15) ? 'cabeca' : rng.chance(0.08) ? 'penalti' : 'normal',
      });
    }
    const resultado = Math.sign(placar[lado] - placar[1 - lado]);
    const sofreu = placar[1 - lado];
    for (const x of t.titulares) {
      const j: Jogador = x.jogador;
      const gl = marcou.get(j.id) ?? 0,
        as = assist.get(j.id) ?? 0;
      const defensor =
        j.posicao === 'GOL' || j.posicao === 'ZAG' || j.posicao === 'LD' || j.posicao === 'LE';
      const nota = clamp(
        6.3 +
          resultado * 0.35 +
          gl * 0.9 +
          as * 0.45 -
          (defensor ? sofreu * 0.25 : 0) +
          (overall(j) - 65) / 60 +
          rng.range(-0.5, 0.5),
        3.5,
        10,
      );
      const amarelo = rng.chance(0.075);
      parts.push({
        jogadorId: j.id,
        lado,
        titular: true,
        minutos: 90,
        nota: Math.round(nota * 10) / 10,
        gols: gl,
        assistencias: as,
        amarelos: amarelo ? 1 : 0,
        vermelho: !amarelo && rng.chance(0.004),
        condicaoFinal: clamp(j.condicao - (22 - j.atr.resistencia / 10), 30, 100),
        lesionado: false,
      });
    }
  }
  gols.sort((a, b) => a.minuto - b.minuto);
  const posseM = Math.round(clamp(50 + (fm - fv) * 0.9 + (neutro ? 0 : 2), 30, 70));

  const est = (lado: 0 | 1): EstatTime => {
    const fin = Math.max(placar[lado], Math.round((lado === 0 ? lm : lv) * 9 + rng.range(-2, 3)));
    const passes = Math.round(4.8 * (lado === 0 ? posseM : 100 - posseM) + rng.range(-20, 20));
    return {
      posse: lado === 0 ? posseM : 100 - posseM,
      finalizacoes: fin,
      noAlvo: Math.max(placar[lado], Math.round(fin * 0.38)),
      xg: Math.round((lado === 0 ? lm : lv) * 100) / 100,
      escanteios: rng.int(1, 9),
      faltas: rng.int(8, 18),
      amarelos: parts.filter((p) => p.lado === lado && p.amarelos).length,
      vermelhos: parts.filter((p) => p.lado === lado && p.vermelho).length,
      passes,
      passesCertos: Math.round(passes * rng.range(0.72, 0.88)),
      impedimentos: rng.int(0, 4),
    };
  };
  return { placar, gols, estat: [est(0), est(1)], participacoes: parts, eventos: [] };
}
