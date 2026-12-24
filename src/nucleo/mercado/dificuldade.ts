/**
 * Dificuldade de contratar: quanto o nível do jogador (e do clube dele) está acima do seu time.
 * Nunca é impossível: cada nível só muda o tamanho do contrato que convence o jogador.
 */
export interface NivelContratacao {
  id: number;
  nome: string;
  /** distância máxima deste nível */ ate: number;
  /** fator sobre o salário que ele pediria a um clube do tamanho dele */ salario: number;
  /** luvas pedidas, em salários */ luvas: number;
  texto: string;
}
/** Fama e raízes: quanto o auge da carreira, o tempo de casa e as poucas trocas de clube pesam. */
export interface RegrasVinculo {
  pesoFama: number;
  porAnoDeCasa: number;
  maxCasa: number;
  porAnoPorClube: number;
  maxFiel: number;
  idolo: number;
  maxIdolo: number;
  rival: number;
  salarioPorPontoDeFama: number;
  precoPorPontoDeFama: number;
}
export interface RegrasContratacao {
  vinculo: RegrasVinculo;
  pesoNivel: number;
  pesoReputacao: number;
  pesoApego: number;
  folga: number;
  salarioPorPontoExtra: number;
  salarioMaximo: number;
  niveis: NivelContratacao[];
}

export interface QuadroContratacao {
  /** geral do jogador e média dos onze melhores do seu time */ geral: number;
  mediaTime: number;
  /** reputação do clube atual (null = sem clube) e do seu */ repAtual: number | null;
  repMeu: number;
  /** ambição 0–100 */ ambicao: number;
  /** pontos por sair de um centro maior do futebol */ apego: number;
  /** maior nível que já teve (fama), temporadas no clube atual, clubes que já defendeu e anos de profissional */
  auge?: number;
  anosDeCasa?: number;
  clubes?: number;
  anosDeCarreira?: number;
  /** joga no rival da mesma cidade */
  rival?: boolean;
  /** facilidade do modo de jogo e da função prometida */ folga: number;
}

/** Pontos por fama e raízes. Quem fez história num clube só, ou já foi dos melhores do mundo, não troca de camisa à toa. */
export function pesoDoVinculo(
  q: QuadroContratacao,
  r: RegrasVinculo,
): { fama: number; casa: number; fiel: number } {
  if (q.repAtual === null)
    return { fama: Math.max(0, (q.auge ?? 0) - q.geral) * r.pesoFama * 0.6, casa: 0, fiel: 0 };
  const auge = q.auge ?? q.geral,
    idolo = Math.min(r.maxIdolo, Math.max(0, auge - 86) * r.idolo);
  const casa = Math.min(r.maxCasa, Math.max(0, (q.anosDeCasa ?? 0) - 1) * r.porAnoDeCasa),
    porClube = q.clubes ? (q.anosDeCarreira ?? 0) / q.clubes : 0;
  return {
    fama: Math.max(0, auge - q.geral) * r.pesoFama + idolo,
    casa,
    fiel: Math.min(r.maxFiel, Math.max(0, porClube - 2.5) * r.porAnoPorClube),
  };
}

/** Zero = jogador do tamanho do seu time. Positivo = acima dele. */
export function distanciaContratacao(q: QuadroContratacao, r: RegrasContratacao): number {
  // quem já foi dos melhores do mundo não se deixa levar só por um clube maior que o atual
  const salto = q.repAtual === null ? 0 : q.repAtual - q.repMeu,
    clube =
      ((q.auge ?? 0) >= 90 ? Math.max(0, salto) : salto) *
      r.pesoReputacao *
      (0.7 + (q.ambicao / 100) * 0.6);
  const v = pesoDoVinculo(q, r.vinculo);
  return (
    (q.geral - q.mediaTime) * r.pesoNivel +
    clube +
    v.fama +
    v.casa +
    v.fiel +
    (q.rival ? r.vinculo.rival : 0) +
    q.apego * r.pesoApego -
    q.folga * r.folga
  );
}

export function nivelContratacao(d: number, r: RegrasContratacao): NivelContratacao {
  const n = r.niveis.find((x) => d < x.ate) ?? r.niveis[r.niveis.length - 1];
  const antes = r.niveis[r.niveis.indexOf(n) - 1];
  // no último nível, quanto maior o abismo, maior o salário
  return n === r.niveis[r.niveis.length - 1] && antes
    ? {
        ...n,
        salario: Math.min(r.salarioMaximo, n.salario + (d - antes.ate) * r.salarioPorPontoExtra),
      }
    : n;
}

/** Quanto o contrato rende por mês para o jogador: luvas contam diluídas nos anos de contrato. */
export function pacoteMensal(salario: number, luvas: number, anos: number): number {
  return salario + luvas / Math.max(1, anos * 12);
}
