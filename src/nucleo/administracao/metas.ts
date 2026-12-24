/** Escolhe a meta da liga: parte do prestígio do clube e sobe ou desce conforme a temporada anterior. */
import metas from '../../../dados/metas.json';
import type { Objetivo } from '../entidades/tipos';

export interface Anterior {
  posicao: number;
  total: number;
  mudou: 'subiu' | 'caiu' | null;
}

interface Situacao {
  rank: number;
  total: number;
  rebaixados: number;
  sobem: number;
  anterior?: Anterior | null;
}

/** Metas possíveis da mais difícil para a mais fácil, já com a posição exigida. */
export function escadaDeMetas(total: number, rebaixados: number, sobem: number) {
  const fundo = total - (rebaixados || Math.max(2, Math.round(total * 0.15)));

  return (sobem ? metas.liga.comAcesso : metas.liga.semAcesso).map((m) => {
    const n =
      m.ate === 1
        ? fundo
        : m.ate === 0
          ? sobem
          : Math.max(1, Math.min(fundo, Math.round(total * m.ate)));
    return {
      posicaoMaxima: n,
      texto: (m.ate === 1 && !rebaixados
        ? 'Fugir das últimas posições (até o {n}º lugar)'
        : m.texto
      ).replace('{n}', String(n)),
      premio: m.premio,
      verba: m.verba,
    };
  });
}

export function objetivoDaTemporada({
  rank,
  total,
  rebaixados,
  sobem,
  anterior,
}: Situacao): Objetivo {
  const escada = escadaDeMetas(total, rebaixados, sobem);
  const topo = sobem ? 0 : 1;

  const base = (sobem ? metas.liga.rankComAcesso : metas.liga.rankSemAcesso).findIndex(
    (f) => rank <= Math.round(total * f),
  );
  let i = Math.max(topo, base < 0 ? escada.length - 1 : base),
    motivo = '';

  if (anterior?.mudou === 'subiu') {
    i = Math.max(
      i,
      rank <= total * 0.35
        ? escada.length - 3
        : rank <= total * 0.65
          ? escada.length - 2
          : escada.length - 1,
    );
    motivo = 'O clube acabou de subir: o primeiro passo é se firmar na divisão nova.';
  } else if (anterior?.mudou === 'caiu') {
    i = Math.min(i, rank <= total * 0.4 ? topo : topo + 1);
    motivo = 'Depois da queda, a ordem é voltar logo para a divisão de cima.';
  } else if (anterior) {
    const alcancou = escada.findIndex((m) => anterior.posicao <= m.posicaoMaxima);
    const feito = alcancou < 0 ? escada.length : alcancou;
    if (anterior.posicao === 1 && !sobem && i <= 2) {
      i = 0;
      motivo = 'Quem é campeão entra para defender o título.';
    } else if (feito < i) {
      i = Math.max(topo, i - Math.ceil((i - feito) / 2));
      motivo = `O ${anterior.posicao}º lugar do ano passado foi acima do esperado. Agora a diretoria quer mais.`;
    } else if (feito > i + 1) {
      i = Math.min(escada.length - 1, i + Math.floor((feito - i) / 2));
      motivo = `Depois do ${anterior.posicao}º lugar do ano passado, a diretoria prefere uma meta mais realista.`;
    } else {
      motivo = 'A diretoria espera manter o nível do ano passado.';
    }
  }
  return { ...escada[i], motivo };
}
