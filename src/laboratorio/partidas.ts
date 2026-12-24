/**
 * Laboratório de partidas: simula milhares de jogos e compara com as faixas de referência.
 * Uso: npm run lab:partidas -- [quantidade] [semente]
 */
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import type { Clube, Competicao, Jogador, Tatica } from '../nucleo/entidades/tipos';
import type { ContextoGerador } from '../nucleo/gerador/jogador';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { gerarClube, gerarElenco } from '../nucleo/gerador/universo';
import { simularPartida, type ResultadoPartida } from '../nucleo/motor-partidas/motor';
import { REFERENCIAS } from '../nucleo/motor-partidas/parametros';
import { escalar } from '../nucleo/tatica/escalacao';
import pacoteJson from '../../dados/universos/ficticio/universo.json';

const pacote = pacoteJson as unknown as PacoteUniverso;
const N = Number(process.argv[2] ?? 4000);
const SEMENTE = Number(process.argv[3] ?? 12345);

export function contextoLab(semente: number): ContextoGerador {
  let id = 0;
  return { rng: criarRng(semente), pacote, novoId: (p) => `${p}${++id}`, temporada: 2027 };
}

export function montarTimes(ctx: ContextoGerador, qtd: number, repMin: number, repMax: number) {
  const comp = { ...pacote.competicoes[0], clubes: [] } as unknown as Competicao;
  const times: { clube: Clube; elenco: Jogador[] }[] = [];

  for (let i = 0; i < qtd; i++) {
    const rep = repMin + ((repMax - repMin) * i) / Math.max(1, qtd - 1);
    const clube = gerarClube(ctx, comp, pacote.cidades[i % pacote.cidades.length], rep);
    times.push({ clube, elenco: gerarElenco(ctx, clube) });
  }
  return times;
}

export function jogar(
  a: { clube: Clube; elenco: Jogador[] },
  b: { clube: Clube; elenco: Jogador[] },
  semente: number,
  ta?: Tatica,
  tb?: Tatica,
): ResultadoPartida {
  const tA = ta ?? a.clube.tatica;
  const tB = tb ?? b.clube.tatica;
  const ea = escalar(a.elenco, tA);
  const eb = escalar(b.elenco, tB);

  return simularPartida({
    mandante: { clubeId: a.clube.id, tatica: tA, titulares: ea.titulares, banco: ea.banco },
    visitante: { clubeId: b.clube.id, tatica: tB, titulares: eb.titulares, banco: eb.banco },
    semente,
    registrarEventos: false,
  });
}

function faixa(nome: string, v: number, [min, max]: number[], casas = 2) {
  const ok = v >= min && v <= max;

  console.log(
    `${ok ? '✔' : '✘'} ${nome.padEnd(26)} ${v.toFixed(casas).padStart(7)}   (referência ${min}–${max})`,
  );
  return ok;
}

function principal() {
  const ctx = contextoLab(SEMENTE);
  const times = montarTimes(ctx, 20, 55, 90);
  const rng = criarRng(SEMENTE + 1);

  let gols = 0;
  let mand = 0;
  let emp = 0;
  let fin = 0;
  let alvo = 0;
  let esc = 0;
  let falt = 0;
  let am = 0;
  let verm = 0;
  let passes = 0;
  let certos = 0;
  let xg = 0;
  let pen = 0;
  let favoritoVence = 0,
    jogosDesequilibrados = 0;
  const inicio = performance.now();

  for (let i = 0; i < N; i++) {
    const ia = rng.int(0, times.length - 1);
    let ib = rng.int(0, times.length - 2);
    if (ib >= ia) ib++;
    const r = jogar(times[ia], times[ib], derivarSemente(SEMENTE, i));
    const [gm, gv] = r.placar;
    gols += gm + gv;
    if (gm > gv) {
      mand++;
    } else if (gm === gv) emp++;
    for (const e of r.estat) {
      fin += e.finalizacoes;
      alvo += e.noAlvo;
      esc += e.escanteios;
      falt += e.faltas;
      am += e.amarelos;
      verm += e.vermelhos;
      passes += e.passes;
      certos += e.passesCertos;
      xg += e.xg;
    }
    pen += r.gols.filter((g) => g.tipo === 'penalti').length;
    if (Math.abs(ia - ib) >= 12) {
      jogosDesequilibrados++;
      const fav = ia > ib ? 0 : 1;
      if ((fav === 0 && gm > gv) || (fav === 1 && gv > gm)) favoritoVence++;
    }
  }
  const ms = performance.now() - inicio;

  console.log(
    `\nLaboratório de partidas — ${N} jogos, semente ${SEMENTE}  (${(ms / N).toFixed(2)} ms/jogo)\n`,
  );
  const t = N * 2;
  let ok = true;
  ok = faixa('Gols por jogo', gols / N, REFERENCIAS.golsPorJogo) && ok;
  ok = faixa('Vitória do mandante', mand / N, REFERENCIAS.vitoriaMandante) && ok;
  ok = faixa('Empates', emp / N, REFERENCIAS.empate) && ok;
  ok = faixa('Finalizações por time', fin / t, REFERENCIAS.finalizacoesPorTime, 1) && ok;
  ok = faixa('No alvo por time', alvo / t, REFERENCIAS.noAlvoPorTime, 1) && ok;
  ok = faixa('Escanteios por time', esc / t, REFERENCIAS.escanteiosPorTime, 1) && ok;
  ok = faixa('Faltas por time', falt / t, REFERENCIAS.faltasPorTime, 1) && ok;
  ok = faixa('Amarelos por time', am / t, REFERENCIAS.amarelosPorTime) && ok;
  ok = faixa('Vermelhos por jogo', verm / N, REFERENCIAS.vermelhosPorJogo) && ok;
  ok = faixa('Acerto de passe', certos / Math.max(1, passes), REFERENCIAS.acertoPasse) && ok;

  console.log(
    `  xG por time ${(xg / t).toFixed(2)} | gols por time ${(gols / t).toFixed(2)} | pênaltis/jogo ${(
      pen / N
    ).toFixed(2)} | passes/time ${(passes / t).toFixed(0)}`,
  );

  console.log(
    `  Favorito (diferença grande de reputação) vence: ${(
      (favoritoVence / Math.max(1, jogosDesequilibrados)) *
      100
    ).toFixed(0)}%`,
  );
  console.log(ok ? '\nTudo dentro das faixas.' : '\nHá indicadores fora das faixas.');
}

if (process.argv[1]?.includes('partidas')) principal();
