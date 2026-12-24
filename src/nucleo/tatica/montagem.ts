/** Utilitários de quem monta o time: táticas prontas, escalações por objetivo e a força de cada setor. */
import prontas from '../../../dados/taticas-prontas.json';
import { overall } from '../entidades/overall';
import type { Jogador, Tatica } from '../entidades/tipos';
import { encaixeContra } from './efeitos';
import { escalar, type Titular } from './escalacao';
import { vagasDaTatica, type Vaga } from './formacoes';

export type TaticaPronta = Pick<
  Tatica,
  'formacao' | 'posicoes' | 'estilo' | 'mentalidade' | 'pressao' | 'linha' | 'ritmo'
> & {
  id: string;
  nome: string;
  desenho: string;
  descricao: string;
};
export const TATICAS_PRONTAS = prontas as unknown as TaticaPronta[];

/** Troca o desenho e o jeito de jogar; capitão, cobradores e banco ficam. O time é escalado de novo para o desenho novo. */
export function usarPronta(
  t: Tatica,
  p: Omit<TaticaPronta, 'id' | 'nome' | 'desenho' | 'descricao'>,
): Tatica {
  const { formacao, estilo, mentalidade, pressao, linha, ritmo } = p;

  return {
    ...t,
    formacao,
    estilo,
    mentalidade,
    pressao,
    linha,
    ritmo,
    posicoes: p.posicoes ? p.posicoes.map((v) => ({ ...v })) : null,
    escalacao: null,
  };
}

export const mesmaTatica = (t: Tatica, p: TaticaPronta) =>
  t.formacao === p.formacao &&
  (t.estilo ?? 'equilibrado') === p.estilo &&
  t.mentalidade === p.mentalidade &&
  t.pressao === p.pressao &&
  t.linha === p.linha &&
  t.ritmo === p.ritmo &&
  vagasDaTatica(t).every((v, i) => {
    const q = vagasDaTatica(p as unknown as Tatica)[i];
    return Math.abs(v.x - q.x) < 0.05 && Math.abs(v.y - q.y) < 0.05;
  });

const media = (l: number[]) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0);

/** Força de cada setor pelo que cada um rende na função em que está. */
export function setores(titulares: Titular[], vagas: Vaga[]) {
  const nota = (serve: (v: Vaga) => boolean) =>
    media(
      titulares
        .filter((x) => serve(vagas[x.vaga]))
        .map((x) => overall(x.jogador, vagas[x.vaga].pos)),
    );

  return {
    ataque: nota((v) => v.pos === 'ATA' || ((v.pos === 'PD' || v.pos === 'PE') && v.x >= 6.6)),
    meio: nota(
      (v) =>
        ['VOL', 'MC', 'MEI'].includes(v.pos) || ((v.pos === 'PD' || v.pos === 'PE') && v.x < 6.6),
    ),
    defesa: nota((v) => ['GOL', 'ZAG', 'LD', 'LE'].includes(v.pos)),
    geral: nota(() => true),
  };
}

/** Geral médio que o elenco alcança num desenho, com a melhor escalação para ele. */
export function encaixe(elenco: Jogador[], t: Tatica): number {
  const x = { ...t, escalacao: null };
  return setores(escalar(elenco, x).titulares, vagasDaTatica(x)).geral;
}

/**
 * Tática pronta para enfrentar o adversário. Contra um time bem mais forte, prefere as cautelosas.
 * No modo `boa`, devolve da segunda à quarta colocada (`sorteio` de 0 a 1 decide): a melhor fica para o treinador descobrir.
 */
export function sugestaoContra(
  deles: Tatica,
  diferenca: number,
  elenco: Jogador[],
  t: Tatica,
  modo: 'melhor' | 'boa' = 'boa',
  sorteio = 0,
): TaticaPronta {
  const cautela = (p: TaticaPronta) =>
    diferenca <= -6
      ? p.mentalidade === 'defensiva'
        ? 4
        : p.linha === 'baixa'
          ? 3
          : p.mentalidade === 'ofensiva'
            ? -4
            : 0
      : diferenca >= 4
        ? p.mentalidade === 'ofensiva'
          ? 1.5
          : p.mentalidade === 'defensiva'
            ? -4
            : 0
        : p.mentalidade === 'defensiva'
          ? -2
          : 0;

  const vale = (p: TaticaPronta) => {
    const x = usarPronta(t, p);
    return (
      encaixe(elenco, x) +
      (encaixeContra(x, deles) - 1) * 45 -
      (encaixeContra(deles, x) - 1) * 30 +
      cautela(p)
    );
  };

  return [...TATICAS_PRONTAS]
    .filter((p) => p.id !== 'tudo')
    .map((p) => ({ p, v: vale(p) }))
    .sort((a, b) => b.v - a.v)[modo === 'melhor' ? 0 : 1 + Math.min(2, Math.floor(sorteio * 3))].p;
}

export type Objetivo = 'melhor' | 'descansar' | 'jovens';

export const OBJETIVOS: { id: Objetivo; nome: string; dica: string }[] = [
  { id: 'melhor', nome: 'Time da comissão', dica: 'Quem eles acham que rende mais hoje' },
  {
    id: 'descansar',
    nome: 'Poupar cansados',
    dica: 'Tira quem está sem fôlego e mantém o nível possível',
  },
  {
    id: 'jovens',
    nome: 'Dar chance aos jovens',
    dica: 'Até 21 anos ganham preferência quando estão perto',
  },
];

/** Escalação pronta para um objetivo, na ordem das vagas. */
export function escalarPara(
  elenco: Jogador[],
  t: Tatica,
  objetivo: Objetivo,
  idade: (j: Jogador) => number,
  olhar: (j: Jogador) => number = () => 1,
): (string | null)[] {
  const peso =
    objetivo === 'descansar'
      ? (j: Jogador) => (j.condicao < 75 ? 0.6 : j.condicao < 88 ? 0.86 : 1)
      : objetivo === 'jovens'
        ? (j: Jogador) => (idade(j) <= 21 ? 1.22 : 1)
        : () => 1;
  const titulares = escalar(
    elenco,
    { ...t, escalacao: null },
    9,
    (j) => peso(j) * olhar(j),
  ).titulares;
  return vagasDaTatica(t).map((_, i) => titulares.find((x) => x.vaga === i)?.jogador.id ?? null);
}

/** Coloca `id` na vaga. Se já era titular, troca de lugar com quem estava. */
export function colocarNaVaga(
  atual: (string | null)[],
  vaga: number,
  id: string,
): (string | null)[] {
  const nova = [...atual],
    de = atual.indexOf(id);
  if (de >= 0) nova[de] = atual[vaga];
  nova[vaga] = id;
  return nova;
}

/** Quem sai do time vai para o banco no lugar de quem entrou; dois reservas trocam entre si. */
export function trocarNoBanco(banco: string[], entra: string, sai: string): string[] {
  const a = banco.indexOf(entra);
  const b = banco.indexOf(sai);
  const nova = [...banco];
  if (a < 0 && b < 0) return banco;
  if (a >= 0) nova[a] = sai;
  if (b >= 0) nova[b] = entra;
  return nova;
}
