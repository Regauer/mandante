/** Falas do técnico: chance de dar certo conforme o momento e o tamanho do efeito. Um empurrão pequeno, nunca o que decide o jogo. */
import FALAS from '../../../dados/falas.json';
import { clamp } from '../aleatoriedade/rng';

export type Prelecao = 'nenhuma' | 'motivar' | 'tranquilizar' | 'cobrar';
export type JogoGrande = 'classico' | 'mataMata' | null;
export type Grito = 'incentivar' | 'cobrar' | 'acalmar';
export interface OpcaoFala<T extends string> {
  tom: T;
  nome: string;
  chance: number;
  recomendada: boolean;
  motivo: string;
}

export interface MomentoPrelecao {
  forca: number;
  moral: number;
  jovens: number;
  temperamento: number;
  derrotas: number;
  vitorias: number;
  decisao: boolean;
  talento: number;
  /** Falas dos últimos jogos: repetir cansa o grupo. */ usadas?: string[];
  /** clássico ou mata-mata: o grupo já entra ligado */ grande?: JogoGrande;
}
export interface MomentoGrito {
  saldo: number;
  minuto: number;
  forca: number;
  moral: number;
  temperamento: number;
  pressao: number;
  repetido: boolean;
  talento: number;
  grande?: JogoGrande;
}

type Motivo = [vale: boolean, peso: number, texto: string];
const P = FALAS.prelecao,
  G = FALAS.grito;
/** Pavio curto: 0 com temperamento até 50, 1 com 90 ou mais. */
const pavio = (t: number) => clamp((t - 50) / 40, 0, 1);

function montar<T extends string>(
  itens: { tom: T; nome: string; base: number; motivos: Motivo[] }[],
  extra: number,
  teto = FALAS.limites[1],
): OpcaoFala<T>[] {
  const l = itens.map(({ tom, nome, base, motivos }) => {
    const ativos = motivos
      .filter((m) => m[0] && Math.abs(m[1]) >= 0.02)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const chance = clamp(
      ativos.reduce((s, m) => s + m[1], base + extra),
      FALAS.limites[0],
      teto,
    );
    return {
      tom,
      nome,
      chance: Math.round(chance * 100) / 100,
      recomendada: false,
      motivo: ativos[0]?.[2] ?? 'Nada no momento pesa a favor ou contra.',
    };
  });
  l.reduce((a, b) => (b.chance > a.chance ? b : a)).recomendada = true;
  return l;
}

export function opcoesPrelecao(m: MomentoPrelecao): OpcaoFala<Prelecao>[] {
  const azarao = m.forca < -5,
    favorito = m.forca > 10,
    ruim = m.derrotas >= 2,
    boa = m.derrotas === 0 && m.vitorias >= 2;
  const cansou = (tom: Prelecao): Motivo => {
    const n = (m.usadas ?? []).filter((t) => t === tom).length;
    return [
      n > 0,
      n * FALAS.prelecaoRepetida,
      n > 1 ? 'O grupo já cansou de ouvir essa conversa.' : 'Você usou essa fala há pouco tempo.',
    ];
  };
  return montar<Prelecao>(
    [
      {
        tom: 'motivar',
        nome: P.motivar.nome,
        base: P.motivar.base,
        motivos: [
          cansou('motivar'),
          [
            !!m.grande,
            FALAS.classico.chance,
            m.grande === 'classico'
              ? 'É clássico: o grupo já entra querendo ouvir isso.'
              : 'É mata-mata: ninguém quer ir para casa hoje.',
          ],
          [azarao, P.motivar.azarao, 'O adversário é mais forte: o grupo quer surpreender.'],
          [
            favorito && !m.grande,
            P.motivar.favorito,
            'Contra um time mais fraco, o discurso empolga menos.',
          ],
          [m.moral < 50, P.motivar.moralBaixa, 'O elenco está precisando de confiança.'],
        ],
      },
      {
        tom: 'tranquilizar',
        nome: P.tranquilizar.nome,
        base: P.tranquilizar.base,
        motivos: [
          cansou('tranquilizar'),
          [
            m.jovens > 0.2,
            P.tranquilizar.jovens * m.jovens,
            'Há muita gente jovem ou que sente a pressão.',
          ],
          [m.decisao, P.tranquilizar.decisao, 'Jogo grande: controlar os nervos ajuda.'],
          [favorito, P.tranquilizar.favorito, 'O time é melhor e só precisa jogar o seu jogo.'],
          [ruim, P.tranquilizar.faseRuim, 'Na má fase, calma demais parece acomodação.'],
        ],
      },
      {
        tom: 'cobrar',
        nome: P.cobrar.nome,
        base: P.cobrar.base,
        motivos: [
          cansou('cobrar'),
          [ruim, P.cobrar.faseRuim, 'A fase é ruim e o grupo sabe que precisa reagir.'],
          [boa, P.cobrar.faseBoa, 'O time vem bem: cobrar agora parece injusto.'],
          [favorito, P.cobrar.favorito, 'Com um time melhor, vencer é obrigação.'],
          [
            true,
            P.cobrar.temperamento * pavio(m.temperamento),
            'Tem gente de pavio curto no elenco.',
          ],
        ],
      },
    ],
    m.talento * FALAS.talentoMotivador,
    m.grande ? FALAS.classico.limite : undefined,
  );
}

export function opcoesGrito(m: MomentoGrito): OpcaoFala<Grito>[] {
  const perdendo = m.saldo < 0,
    vencendo = m.saldo > 0,
    ouviu: Motivo = [m.repetido, G.repetido, 'O time acabou de ouvir você: espere alguns minutos.'];
  return montar<Grito>(
    [
      {
        tom: 'incentivar',
        nome: G.incentivar.nome,
        base: G.incentivar.base,
        motivos: [
          ouviu,
          [
            !!m.grande,
            FALAS.classico.chance,
            m.grande === 'classico'
              ? 'É clássico: a torcida e o time respondem juntos.'
              : 'É mata-mata: o time joga a vida.',
          ],
          [perdendo, G.incentivar.perdendo, 'O time está atrás e precisa de apoio.'],
          [m.saldo >= 2, G.incentivar.goleando, 'Com o jogo na mão, muda pouco.'],
          [m.moral < 50, G.incentivar.moralBaixa, 'O time está sem confiança.'],
        ],
      },
      {
        tom: 'cobrar',
        nome: G.cobrar.nome,
        base: G.cobrar.base,
        motivos: [
          ouviu,
          [perdendo, G.cobrar.perdendo, 'O placar pede uma reação.'],
          [vencendo, G.cobrar.vencendo, 'Vencendo, a bronca pega mal.'],
          [
            m.forca > 5 && !vencendo,
            G.cobrar.favoritoSemVencer,
            'O time é melhor e não está vencendo.',
          ],
          [
            true,
            G.cobrar.temperamento * pavio(m.temperamento),
            'Tem gente de pavio curto em campo.',
          ],
        ],
      },
      {
        tom: 'acalmar',
        nome: G.acalmar.nome,
        base: G.acalmar.base,
        motivos: [
          ouviu,
          [vencendo, G.acalmar.vencendo, 'Na frente, segurar a bola ajuda.'],
          [m.pressao < 50, G.acalmar.pressaoBaixa, 'O time sente a pressão.'],
          [
            perdendo && m.minuto >= 65,
            G.acalmar.perdendoNoFim,
            'Perdendo e com pouco tempo, calma demais atrapalha.',
          ],
        ],
      },
    ],
    m.talento * FALAS.talentoMotivador,
    m.grande ? FALAS.classico.limite : undefined,
  );
}

/** Em clássico e mata-mata, motivar rende mais do que num jogo comum. */
const forte = (tom: string, deu: boolean, grande?: JogoGrande) =>
  grande && deu && (tom === 'motivar' || tom === 'incentivar') ? FALAS.classico.efeito : 1;
export const efeitoPrelecao = (tom: Prelecao, deu: boolean, grande?: JogoGrande) => ({
  moral: P[tom][deu ? 'acerto' : 'erro'].moral * forte(tom, deu, grande),
  animo: P[tom][deu ? 'acerto' : 'erro'].animo * forte(tom, deu, grande),
  texto: P[tom][deu ? 'bom' : 'ruim'],
});
export const efeitoGrito = (tom: Grito, deu: boolean, grande?: JogoGrande) => ({
  bonus: G[tom][deu ? 'acerto' : 'erro'] * forte(tom, deu, grande),
  texto: G[tom][deu ? 'bom' : 'ruim'],
});
export const DURACAO_GRITO = G.duracaoMinutos;
