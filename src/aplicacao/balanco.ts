/** Balanço da temporada do gestor, lido logo depois do encerramento (antes de os números dos jogadores zerarem). */
import type { Jogador, Meta } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

export interface Balanco {
  temporada: number;
  clubeId: string;
  competicaoId: string;
  posicao: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  cumpriu: boolean;
  objetivo: string;
  subiu: boolean;
  caiu: boolean;
  titulos: string[];
  metas: Meta[];
  artilheiro?: { j: Jogador; valor: number };
  garcom?: { j: Jogador; valor: number };
  melhor?: { j: Jogador; valor: number };
  evoluiu?: { j: Jogador; valor: number };
}

export function balancoDaTemporada(jogo: Jogo): Balanco | null {
  const e = jogo.estado;
  const g = e.gestor;
  const h = g.historico.at(-1);
  const r = e.historico.at(-1);
  if (!h || !g.clubeId || h.temporada !== e.temporada || h.clubeId !== g.clubeId) return null;

  const maior = (f: (j: Jogador) => number) => {
    const j = jogo
      .elenco(h.clubeId)
      .reduce<Jogador | null>((a, b) => (f(b) > (a ? f(a) : 0) ? b : a), null);
    return j ? { j, valor: f(j) } : undefined;
  };

  return {
    temporada: h.temporada,
    clubeId: h.clubeId,
    competicaoId: h.competicaoId,
    posicao: h.posicao,
    vitorias: h.vitorias,
    empates: h.empates,
    derrotas: h.derrotas,
    cumpriu: h.posicao <= h.objetivo,
    objetivo: g.objetivo?.texto ?? '',
    subiu: !!r?.acessos.includes(h.clubeId),
    caiu: !!r?.rebaixados.includes(h.clubeId),
    titulos: g.titulos
      .filter((t) => t.temporada === h.temporada && t.clubeId === h.clubeId)
      .map((t) => t.competicaoId),
    metas: jogo.metas.lista().filter((m) => m.tipo !== 'liga' && m.temporada === h.temporada),
    artilheiro: maior((j) => j.temporada.gols),
    garcom: maior((j) => j.temporada.assistencias),
    melhor: maior((j) => (j.temporada.jogos >= 10 ? j.temporada.notaSoma / j.temporada.jogos : 0)),
    evoluiu: maior((j) => jogo.ganhoGeral(j).temporada),
  };
}
