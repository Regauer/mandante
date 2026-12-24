/** Condições realistas de cada partida: junta o lugar do estádio, o mês e a viagem. Só vale quando a carreira liga a opção; o tempo de cada jogo é sempre o mesmo para a mesma carreira. */
import C from '../../dados/condicoes.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import type { Clube } from '../nucleo/entidades/tipos';
import { type Condicoes, distanciaKm, tempoDoLugar } from '../nucleo/motor-partidas/condicoes';
import { partes } from '../nucleo/tempo/datas';
import type { Jogo } from './jogo';

type Geo = [number, number, number];
const SELECOES = C.selecoes as unknown as Record<string, Geo | undefined>;

/** Onde o clube (ou a seleção) joga. Sem o dado, um lugar neutro: nem alto, nem longe. */
export function lugarDe(jogo: Jogo, c: Clube): { geo: Geo; pais: string; sabe: boolean } {
  const pais = jogo.estado.clubes[c.id] ? jogo.paisDo(c.id) : c.sigla;
  const geo = c.lugar ?? SELECOES[c.sigla];
  return { geo: geo ?? [-20, -47, 300], pais, sabe: !!geo };
}

/** Tempo, gramado, altitude e viagem do jogo entre `m` (casa) e `v`. */
export function condicoesDoJogo(
  jogo: Jogo,
  m: Clube,
  v: Clube,
  dia: number,
  chave: string,
): Condicoes {
  const a = lugarDe(jogo, m);
  const b = lugarDe(jogo, v);
  const rng = criarRng(derivarSemente(jogo.estado.semente, `tempo:${chave}`));
  const t = tempoDoLugar(a.geo, a.pais, partes(dia).mes - 1, m.reputacao, () => rng.range(0, 1));
  const sabem = a.sabe && b.sabe;

  return {
    ...t,
    subiu: [0, sabem ? Math.max(0, a.geo[2] - b.geo[2]) : 0],
    viagem: [0, sabem ? distanciaKm(a.geo, b.geo) : 0],
  };
}

/** As da carreira: ausentes quando a opção está desligada. */
export const condicoesDaCarreira = (
  jogo: Jogo,
  m: Clube,
  v: Clube,
  dia: number,
  chave: string,
): Condicoes | undefined =>
  jogo.estado.condicoesReais ? condicoesDoJogo(jogo, m, v, dia, chave) : undefined;

export type CondicaoRapida = 'iguais' | 'reais' | 'chuva' | 'temporal' | 'calor' | 'altitude';

export const CONDICOES_RAPIDAS: [CondicaoRapida, string][] = [
  ['iguais', 'Iguais para todos'],
  ['reais', 'Do lugar do estádio'],
  ['chuva', 'Chuva fraca'],
  ['temporal', 'Chuva forte'],
  ['calor', 'Calor de 35 °C'],
  ['altitude', 'Altitude de 3.600 m'],
];

/** Para o jogo rápido: escolher o tempo na mão. */
export function condicaoRapida(
  jogo: Jogo,
  q: CondicaoRapida,
  m: Clube,
  v: Clube,
  numero: number,
): Condicoes | undefined {
  if (q === 'iguais') return undefined;
  const real = condicoesDoJogo(jogo, m, v, jogo.estado.dia, `rapido:${m.id}:${v.id}:${numero}`);
  if (q === 'reais') return real;

  const base: Condicoes = {
    chuva: 'nao',
    temperatura: 21,
    altitude: 100,
    gramado: 78,
    subiu: [0, 0],
    viagem: [0, 0],
  };

  return q === 'chuva'
    ? { ...base, chuva: 'leve', temperatura: 18 }
    : q === 'temporal'
      ? { ...base, chuva: 'forte', temperatura: 16, gramado: 52 }
      : q === 'calor'
        ? { ...base, temperatura: 35 }
        : { ...base, temperatura: 9, altitude: 3600, subiu: [0, 3500] };
}

/** Resumo curto: "Chuva forte, 16 °C, 3.600 m". */
export function resumoCondicoes(c: Condicoes): string {
  return [
    c.chuva === 'forte'
      ? 'Chuva forte'
      : c.chuva === 'leve'
        ? 'Chuva fraca'
        : c.temperatura > 29
          ? 'Muito calor'
          : 'Tempo seco',
    `${c.temperatura} °C`,
    ...(c.altitude > C.altitude.desde
      ? [`${(Math.round(c.altitude / 10) * 10).toLocaleString('pt-BR')} m de altitude`]
      : []),
    ...(c.gramado < C.gramado.ruim ? ['gramado ruim'] : []),
  ].join(', ');
}
