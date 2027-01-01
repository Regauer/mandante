/**
 * Simulação estatística rápida (sem lance a lance), para partidas que ninguém assiste: jogos entre clubes estrangeiros.
 * Devolve o mesmo formato do motor completo para que estatísticas, artilharia, cansaço e lesões funcionem igual.
 * Determinística pela semente. Núcleo puro.
 */
import { cru } from '../entidades/escala';
import { clamp, criarRng } from '../aleatoriedade/rng';
import { overall } from '../entidades/overall';
import type { EstatTime, GolPartida, Jogador, Posicao } from '../entidades/tipos';
import { vagasDaTatica } from '../tatica/formacoes';
import { type Condicoes, efeitoDasCondicoes } from './condicoes';
import RAPIDO from '../../../dados/rapido.json';
import { forcaDaZebra } from './zebra';
import type { ParticipacaoJogador, ResultadoPartida, TimeEntrada } from './motor';

const PESO_GOL: Record<Posicao, number> = { GOL: 0, ZAG: 0.35, LD: 0.4, LE: 0.4, VOL: 0.7, MC: 1.4, MEI: 2.6, PD: 2.9, PE: 2.9, ATA: 3.4 };

const TROCAS_FORA = 3, SETOR: Record<Posicao, number> = { GOL: 0, ZAG: 1, LD: 1, LE: 1, VOL: 2, MC: 2, MEI: 2, PD: 3, PE: 3, ATA: 3 };

function forca(t: TimeEntrada): number {
  const vagas = vagasDaTatica(t.tatica), l = t.titulares.map((x) => cru(overall(x.jogador, vagas[x.vaga]?.pos ?? x.jogador.posicao)) * (0.8 + 0.2 * clamp(x.jogador.condicao / 100, 0, 1)));
  return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
}

/** Time ofensivo abre o jogo (para os dois lados); time fechado trava. */
const abertura = (t: TimeEntrada) => (t.tatica.mentalidade === 'ofensiva' ? 1.08 : t.tatica.mentalidade === 'defensiva' ? 0.9 : 1);

function poisson(lambda: number, u: () => number): number {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= u(); } while (p > L && k < 12);
  return k - 1;
}

export function simularRapido(mandante: TimeEntrada, visitante: TimeEntrada, semente: number, neutro = false, condicoes?: Condicoes, penaltis = 1, /** Gols da ida, quando o empate leva à prorrogação. */ prorroga?: [number, number] | null): ResultadoPartida {
  const rng = criarRng(semente);
  const u = () => rng.range(0, 1);
  const amb = condicoes ? efeitoDasCondicoes(condicoes) : null; // aqui só pesam a altitude e o cansaço da viagem
  const fm = forca(mandante) + (amb?.time[0].bonus ?? 0), fv = forca(visitante) + (amb ? amb.time[1].bonus - amb.time[1].folego * 0.1 : 0);
  const casa = neutro ? 1 : 1.12;
  const ab = abertura(mandante) * abertura(visitante);
  // diferença grande pesa menos conforme a tática, o mando, a moral, o cansaço e o dia (zebra.ts)
  const bruta = fm - fv, menorEmCasa = bruta < 0, excesso = Math.max(0, Math.abs(bruta) - 7);
  const d = Math.sign(bruta) * (Math.abs(bruta) - excesso * forcaDaZebra(menorEmCasa ? mandante : visitante, menorEmCasa ? visitante : mandante, menorEmCasa && !neutro, u() * 2 - 1));
  // entre times parecidos cada ponto conta mais (o campeão se separa do resto); em diferença grande, como antes, para não aumentar as goleadas
  const aperta = 1 + clamp(((fm + fv) / 2 - RAPIDO.separa.de) * RAPIDO.separa.porPonto, 0, RAPIDO.separa.maximo), peso = Math.sign(d) * ((Math.min(6, Math.abs(d)) / 13) * aperta + Math.max(0, Math.abs(d) - 6) / 19);
  const lm = clamp(1.3 * Math.exp(peso) * casa * ab, 0.2, 4.2);
  const lv = clamp(1.3 * Math.exp(-peso) / casa * ab, 0.15, 4);
  const placar: [number, number] = [poisson(lm, u), poisson(lv, u)], extra = !!prorroga && placar[0] + prorroga[0] === placar[1] + prorroga[1], noExtra: [number, number] = extra ? [poisson(lm / 3.2, u), poisson(lv / 3.2, u)] : [0, 0], normal: [number, number] = [...placar]; placar[0] += noExtra[0]; placar[1] += noExtra[1];
  const gols: GolPartida[] = [];
  const parts: ParticipacaoJogador[] = [];
  const times = [mandante, visitante];
  for (const lado of [0, 1] as const) {
    const t = times[lado];
    const marcou = new Map<string, number>(), assist = new Map<string, number>();
    // parte dos gols sai de pênalti: mais se o batedor é bom, menos se o goleiro do outro lado pega
    const nota = (j: Jogador) => (j.atr.finalizacao + j.atr.compostura + j.atr.bolasParadas) / 3, batedor = t.titulares.map((x) => x.jogador).filter((j) => j.posicao !== 'GOL').sort((a, b) => nota(b) - nota(a))[0], gk = times[1 - lado].titulares.find((x) => x.jogador.posicao === 'GOL')?.jogador, pPenalti = batedor ? 0.075 * penaltis * clamp(Math.exp((nota(batedor) - (gk ? (gk.atr.defesaPenaltis + gk.atr.reflexos) / 2 : 20)) / 80), 0.65, 1.25) : 0;
    for (let g = 0; g < placar[lado]; g++) {
      if (batedor && rng.chance(pPenalti)) { marcou.set(batedor.id, (marcou.get(batedor.id) ?? 0) + 1); gols.push({ minuto: g >= normal[lado] ? rng.int(91, 120) : rng.int(3, 90), clubeId: t.clubeId, jogadorId: batedor.id, assistenciaId: null, tipo: 'penalti' }); continue; }
      const autor = rng.weighted(t.titulares, (x) => PESO_GOL[x.jogador.posicao] * (0.5 + x.jogador.atr.finalizacao / 100) + 0.01).jogador;
      const outros = t.titulares.filter((x) => x.jogador.id !== autor.id);
      const garcom = rng.chance(0.72) && outros.length ? rng.weighted(outros, (x) => (PESO_GOL[x.jogador.posicao] + (['GOL', 'ZAG'].includes(x.jogador.posicao) ? 0.25 : 1)) * (0.5 + x.jogador.atr.passe / 100) ** 2).jogador : null;
      marcou.set(autor.id, (marcou.get(autor.id) ?? 0) + 1);
      if (garcom) assist.set(garcom.id, (assist.get(garcom.id) ?? 0) + 1);
      gols.push({ minuto: g >= normal[lado] ? rng.int(91, 120) : Math.min(90, 1 + Math.floor(90 * rng.next() ** 0.9)), clubeId: t.clubeId, jogadorId: autor.id, assistenciaId: garcom?.id ?? null, tipo: rng.chance(0.16) ? 'cabeca' : 'normal' });
    }
    const resultado = Math.sign(placar[lado] - placar[1 - lado]);
    const sofreu = placar[1 - lado], nivel = t.titulares.reduce((s, x) => s + overall(x.jogador), 0) / Math.max(1, t.titulares.length); // quem sobra no time aparece mais, como no motor completo
    for (const x of t.titulares) {
      const j: Jogador = x.jogador;
      const gl = marcou.get(j.id) ?? 0, as = assist.get(j.id) ?? 0;
      const defensor = j.posicao === 'GOL' || j.posicao === 'ZAG' || j.posicao === 'LD' || j.posicao === 'LE';
      const nota = clamp((defensor ? 6.65 : 6.3) + resultado * 0.35 + gl * 0.9 + as * 0.45 - (defensor ? sofreu * 0.25 - (sofreu ? 0 : 0.4) : 0) + (overall(j) - 65) / 60 + Math.max(0, overall(j) - nivel) / 22 + rng.range(-0.5, 0.5), 3.5, 10);
      const amarelo = rng.chance(0.15);
      parts.push({
        jogadorId: j.id, lado, titular: true, minutos: extra ? 120 : 90, nota: Math.round(nota * 10) / 10, gols: gl, assistencias: as,
        amarelos: amarelo ? 1 : 0, vermelho: !amarelo && rng.chance(0.004), condicaoFinal: clamp(j.condicao - (22 - j.atr.resistencia / 10), 30, 100), lesionado: false,
      });
    }
    // três trocas no segundo tempo: sai quem não marcou nem deu passe, entra alguém da mesma posição ou do mesmo setor
    const banco = (t.banco ?? []).filter((j) => j.posicao !== 'GOL'), saem = rng.shuffle(parts.filter((p) => p.lado === lado && !p.gols && !p.assistencias && !p.vermelho)).slice(0, TROCAS_FORA + 1);
    for (const p of saem) {
      if (parts.filter((q) => q.lado === lado && !q.titular).length >= TROCAS_FORA) break;
      const sai = t.titulares.find((x) => x.jogador.id === p.jogadorId)!.jogador; if (sai.posicao === 'GOL' || !banco.length) continue;
      const min = rng.int(58, 84), entra = rng.weighted(banco, (j) => (j.posicao === sai.posicao ? 6 : SETOR[j.posicao] === SETOR[sai.posicao] ? 2 : 0.1)); banco.splice(banco.indexOf(entra), 1);
      p.minutos = min; p.condicaoFinal = clamp(sai.condicao - (22 - sai.atr.resistencia / 10) * (min / 90), 30, 100);
      parts.push({ jogadorId: entra.id, lado, titular: false, minutos: 90 - min, nota: Math.round(clamp(6.2 + resultado * 0.2 + (overall(entra) - 65) / 80 + rng.range(-0.3, 0.3), 3.5, 10) * 10) / 10, gols: 0, assistencias: 0, amarelos: 0, vermelho: false, condicaoFinal: clamp(entra.condicao - (22 - entra.atr.resistencia / 10) * (1 - min / 90), 30, 100), lesionado: false });
    }
  }
  gols.sort((a, b) => a.minuto - b.minuto);
  const posseM = Math.round(clamp(50 + (fm - fv) * 0.9 + (neutro ? 0 : 2), 30, 70));
  const est = (lado: 0 | 1): EstatTime => {
    const fin = Math.max(placar[lado], Math.round((lado === 0 ? lm : lv) * 9 + rng.range(-2, 3)));
    const passes = Math.round(8.8 * (lado === 0 ? posseM : 100 - posseM) + rng.range(-20, 20));
    return {
      posse: lado === 0 ? posseM : 100 - posseM, finalizacoes: fin, noAlvo: Math.max(placar[lado], Math.round(fin * 0.38)), xg: Math.round((lado === 0 ? lm : lv) * 100) / 100,
      escanteios: rng.int(2, 8), faltas: rng.int(8, 18), amarelos: parts.filter((p) => p.lado === lado && p.amarelos).length, vermelhos: parts.filter((p) => p.lado === lado && p.vermelho).length,
      passes, passesCertos: Math.round(passes * rng.range(0.72, 0.88)), impedimentos: rng.int(0, 4),
    };
  };
  return { ...(extra ? { prorroga: true } : {}), placar, gols, estat: [est(0), est(1)], participacoes: parts, eventos: [] };
}
