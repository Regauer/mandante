/** Decisões do técnico adversário: quem poupar, formação e postura para um jogo. Núcleo puro; os números vêm de dados/tecnico-ia.json. */
import type { Rng } from '../aleatoriedade/rng';
import type { FormacaoId, Jogador, Tatica } from '../entidades/tipos';
import { comMemoria, escalar, valorNaVaga, type Escalacao } from './escalacao';
import { LISTA_FORMACOES, vagasDaTatica } from './formacoes';

export type Rodizio = 'completo' | 'misto' | 'reservas';

export interface RegrasTecnico {
  rodizio: { diasAteDecisao: number; diferencaMinima: number; chanceBase: number; reservasAte: number; condicaoCansada: number; chanceCansaco: number; misto: number[]; reservas: number[]; pesoMisto: number; pesoReservas: number; pesoCansado: number };
  /** Peso de quem veio emprestado com vaga de titular combinada. */
  titularPrometido: number;
  variacao: { escalacao: number; bonusJovemSemObjetivo: number; idadeJovem: number };
  formacao: { chance: number; chanceMaFase: number; derrotasMaFase: number; chanceAzarao: number; encaixeMinimo: number; azarao: string[] };
  postura: { diferenca: number; chance: number; surpresa: number; mando: number };
  chancePerfil: number;
}

export interface SituacaoJogo {
  /** 0 (não vale nada) a 1 (final). */
  importancia: number;
  /** Próximo jogo do clube, se for logo em seguida. */
  proxima: { importancia: number; dias: number } | null;
  /** Força do time menos a do adversário, já com o mando. */
  diferenca: number;
  derrotasSeguidas: number;
  perfil: Partial<Tatica>;
  /** Chance de jogar com o `perfil` neste jogo; ausente = a regra geral. */
  chancePerfil?: number;
  /** Formações que este time costuma usar, com o peso de cada uma, e a chance de trocar a principal por outra delas. */
  usa?: { formacoes: [FormacaoId, number][]; chance: number };
  temporada: number;
}

export interface PlanoJogo extends Escalacao { tatica: Tatica; rodizio: Rodizio; poupados: Jogador[]; mudouFormacao: boolean }

export function decidirRodizio(s: SituacaoJogo, condicaoMedia: number, r: RegrasTecnico['rodizio'], rng: Rng): Rodizio {
  const p = s.proxima, ganho = p ? p.importancia - s.importancia : 0;
  if (p && p.dias <= r.diasAteDecisao && ganho >= r.diferencaMinima && rng.chance(Math.min(0.95, r.chanceBase + ganho))) return s.importancia <= r.reservasAte ? 'reservas' : 'misto';
  if (condicaoMedia < r.condicaoCansada && s.importancia < 0.7 && rng.chance(r.chanceCansaco)) return 'misto';
  return 'completo';
}

/** Monta o time poupando os mais desgastados e importantes. Um reserva só entra se não for muito pior: elenco curto poupa menos. */
export function escalarPoupando(elenco: Jogador[], tatica: Tatica, rodizio: Rodizio, r: RegrasTecnico['rodizio'], quantos: number, peso: (j: Jogador) => number = () => 1, cheio = escalar(elenco, tatica, undefined, peso)) {
  if (rodizio === 'completo') return { ...cheio, poupados: [] as Jogador[] };
  const vagas = vagasDaTatica(tatica);
  const ordem = cheio.titulares.filter((t) => !(t.jogador.emprestimo?.papel === 'titular' && t.jogador.condicao >= r.condicaoCansada)).filter((t) => rodizio === 'reservas' || vagas[t.vaga].pos !== 'GOL')
    .sort((a, b) => (valorNaVaga(b.jogador, vagas[b.vaga].pos) - b.jogador.condicao * 0.5) - (valorNaVaga(a.jogador, vagas[a.vaga].pos) - a.jogador.condicao * 0.5));
  const poupar = new Set(ordem.slice(0, quantos).map((t) => t.jogador.id)), corte = rodizio === 'reservas' ? r.pesoReservas : r.pesoMisto;
  const esc = escalar(elenco, { ...tatica, escalacao: null }, undefined, (j) => peso(j) * (poupar.has(j.id) ? corte : 1));
  const jogam = new Set(esc.titulares.map((t) => t.jogador.id));
  return { ...esc, poupados: cheio.titulares.map((t) => t.jogador).filter((j) => !jogam.has(j.id)) };
}

const encaixe = (e: Escalacao, t: Tatica) => { const v = vagasDaTatica(t); return e.titulares.reduce((s, x) => s + valorNaVaga(x.jogador, v[x.vaga].pos), 0); };

export function planejarJogo(elenco: Jogador[], base: Tatica, s: SituacaoJogo, r: RegrasTecnico, rng: Rng): PlanoJogo { return comMemoria(() => montarPlano(elenco, base, s, r, rng)); }
function montarPlano(elenco: Jogador[], base: Tatica, s: SituacaoJogo, r: RegrasTecnico, rng: Rng): PlanoJogo {
  let tatica: Tatica = { ...base, escalacao: null, ...(rng.chance(s.chancePerfil ?? r.chancePerfil) ? s.perfil : {}) };
  // postura conforme o tamanho do adversário, com alguma surpresa
  const pt = r.postura;
  if (s.diferenca >= pt.diferenca && rng.chance(pt.chance)) tatica.mentalidade = 'ofensiva';
  else if (s.diferenca <= -pt.diferenca && rng.chance(pt.chance)) { tatica.mentalidade = 'defensiva'; tatica.linha = 'baixa'; }
  else if (rng.chance(pt.surpresa)) tatica.mentalidade = rng.chance(0.5) ? 'ofensiva' : 'defensiva';

  const v = r.variacao, sorte = new Map(elenco.map((j) => [j.id, 1 + rng.range(-v.escalacao, v.escalacao)]));
  const peso = (j: Jogador) => sorte.get(j.id)! * (j.emprestimo?.papel === 'titular' ? r.titularPrometido : 1) * (j.condicao < r.rodizio.condicaoCansada && s.importancia < 0.9 ? r.rodizio.pesoCansado : 1)
    * (s.importancia <= 0.26 && s.temporada - j.anoNascimento <= v.idadeJovem ? 1 + v.bonusJovemSemObjetivo : 1);
  const normal = escalar(elenco, tatica, undefined, peso);

  // formação: muda em má fase, contra time muito mais forte ou só para variar, desde que o elenco encaixe
  // quem alterna desenhos na vida real alterna aqui também
  const outras = s.usa?.formacoes.filter(([x]) => x !== base.formacao) ?? []; let habitual = normal;
  if (outras.length && rng.chance(s.usa!.chance)) { const total = s.usa!.formacoes.reduce((a, [, n]) => a + n, 0); if (rng.chance(Math.min(0.85, outras.reduce((a, [, n]) => a + n, 0) / Math.max(1, total) + 0.25))) { const nova: Tatica = { ...tatica, formacao: rng.weighted(outras, ([, n]) => n)[0], posicoes: null }, outra = escalar(elenco, nova, undefined, peso); if (encaixe(outra, nova) >= encaixe(normal, tatica) * 0.93) { habitual = outra; tatica = nova; } } }
  const f = r.formacao, azarao = s.diferenca <= -pt.diferenca;
  let mudouFormacao = tatica.formacao !== base.formacao, escolhida = habitual;
  if (!mudouFormacao && rng.chance(s.derrotasSeguidas >= f.derrotasMaFase ? f.chanceMaFase : azarao ? f.chanceAzarao : f.chance)) {
    const opcoes = (azarao ? f.azarao as FormacaoId[] : LISTA_FORMACOES).filter((x) => x !== base.formacao);
    if (opcoes.length) {
      const nova: Tatica = { ...tatica, formacao: rng.pick(opcoes), posicoes: null };
      const outra = escalar(elenco, nova, undefined, peso);
      if (encaixe(outra, nova) >= encaixe(normal, tatica) * f.encaixeMinimo) { escolhida = outra; tatica = nova; mudouFormacao = true; }
    }
  }
  const cond = normal.titulares.reduce((x, t) => x + t.jogador.condicao, 0) / Math.max(1, normal.titulares.length);
  const rodizio = decidirRodizio(s, cond, r.rodizio, rng);
  const faixa = rodizio === 'reservas' ? r.rodizio.reservas : r.rodizio.misto;
  const esc = escalarPoupando(elenco, tatica, rodizio, r.rodizio, rng.int(faixa[0], faixa[1]), peso, escolhida);
  return { ...esc, tatica, rodizio: esc.poupados.length >= 2 ? rodizio : 'completo', mudouFormacao };
}
