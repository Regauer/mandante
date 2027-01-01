/** Falas do técnico. Sem sorteio: cada uma dá uma coisa e cobra outra, e o momento aumenta o que ela dá. */
import FALAS from '../../../dados/falas.json';
import { clamp } from '../aleatoriedade/rng';

export type Prelecao = 'nenhuma' | 'confiar' | 'motivar' | 'tranquilizar' | 'cobrar' | 'cautela';
export type JogoGrande = 'classico' | 'mataMata' | null;
export type Grito = 'continua' | 'paraCima' | 'aperta' | 'calma' | 'fecha' | 'acorda';
/** Efeito por um tempo. Pontos e passe somam; o resto multiplica. */
export interface FaseFala { dura: number; pontos?: number; passe?: number; pressao?: number; cansa?: number; cria?: number; cede?: number; cartao?: number }
export interface OpcaoFala<T extends string> { tom: T; nome: string; mais: string; menos: string; /** O momento ajuda esta fala. */ combina: boolean; motivo: string; fases: FaseFala[] }

export interface MomentoPrelecao { forca: number; moral: number; jovens: number; temperamento: number; derrotas: number; vitorias: number; talento: number; /** Falas dos últimos jogos: repetir cansa o grupo. */ usadas?: string[]; grande?: JogoGrande }
export interface MomentoGrito { saldo: number; minuto: number; forca: number; temperamento: number; pressao: number; talento: number; vestiario?: boolean; grande?: JogoGrande }

type Motivo = [vale: boolean, vezes: number, texto: string];
const M = FALAS.momento, P = FALAS.prelecao as Record<Prelecao, { nome: string; mais: string; menos: string; moral: number; semVencer?: number; bom: string; fases: FaseFala[] }>, G = FALAS.grito as Record<Grito, { nome: string; mais: string; menos: string; bom: string; fases: FaseFala[] }>;

/** Aumenta ou diminui só a parte boa da fala. */
function render(fases: FaseFala[], k: number, cartao = 1): FaseFala[] {
  const soma = (v?: number) => (v && v > 0 ? v * k : v), vezes = (v: number | undefined, bomAcima: boolean) => (v !== undefined && v > 1 === bomAcima ? 1 + (v - 1) * k : v);
  return fases.map((f) => { const r: FaseFala = { ...f, pontos: soma(f.pontos), passe: soma(f.passe), pressao: vezes(f.pressao, true), cria: vezes(f.cria, true), cede: vezes(f.cede, false), cartao: f.cartao && f.cartao > 1 ? 1 + (f.cartao - 1) * cartao : f.cartao }; for (const q of Object.keys(r) as (keyof FaseFala)[]) if (r[q] === undefined) delete r[q]; return r; });
}
function opcao<T extends string>(tom: T, f: { nome: string; mais: string; menos: string; fases: FaseFala[] }, motivos: Motivo[], geral: number, pavio: boolean): OpcaoFala<T> {
  const ativos = motivos.filter((m) => m[0]), k = ativos.reduce((s, m) => s * m[1], geral), bom = ativos.find((m) => m[1] > 1), ruim = ativos.find((m) => m[1] < 1), v = ruim ?? bom;
  return { tom, nome: f.nome, mais: f.mais, menos: pavio && f.fases.some((x) => (x.cartao ?? 1) > 1) ? `${f.menos}. Há gente de pavio curto` : f.menos, combina: !!bom && !ruim, motivo: v?.[2] ?? '', fases: render(f.fases, k, pavio ? FALAS.pavioCurto / 0.75 : 1) };
}

export function opcoesPrelecao(m: MomentoPrelecao): OpcaoFala<Prelecao>[] {
  const azarao = m.forca < -5, favorito = m.forca > 10, geral = 1 + m.talento * FALAS.talentoMotivador, pavio = m.temperamento > 65;
  const repetiu = (tom: Prelecao): Motivo => { const n = (m.usadas ?? []).filter((t) => t === tom).length; return [n > 0, clamp(1 - n * FALAS.repetida, 0.25, 1), n > 1 ? 'O grupo cansou de ouvir essa conversa: rende menos.' : 'Você usou essa fala há pouco tempo: rende menos.']; };
  const o = (tom: Prelecao, motivos: Motivo[]) => opcao(tom, P[tom], [repetiu(tom), ...motivos], geral, pavio);
  return [
    opcao('confiar', P.confiar, [], geral, false),
    o('motivar', [[!!m.grande, M.classico, m.grande === 'classico' ? 'É clássico: vale mais hoje.' : 'É mata-mata: vale mais hoje.'], [azarao, M.azarao, 'O adversário é mais forte: o grupo quer surpreender.']]),
    o('tranquilizar', [[m.jovens > 0.35, M.jovens, 'Há muita gente jovem ou que sente a pressão.']]),
    o('cobrar', [[favorito, M.favorito, 'Com um time melhor, vencer é obrigação.'], [m.derrotas >= 2, M.faseRuim, 'A fase é ruim e o grupo sabe que precisa reagir.']]),
    o('cautela', [[azarao, M.azarao, 'O adversário é mais forte: faz sentido se proteger.']]),
  ];
}

export function opcoesGrito(m: MomentoGrito): OpcaoFala<Grito>[] {
  const perdendo = m.saldo < 0, vencendo = m.saldo > 0, V = FALAS.vestiario, geral = (1 + m.talento * FALAS.talentoMotivador) * (m.vestiario ? V.peso : 1), pavio = m.temperamento > 65;
  const o = (tom: Grito, motivos: Motivo[]) => { const r = opcao(tom, G[tom], motivos, geral, pavio); return m.vestiario ? { ...r, fases: r.fases.slice(0, 1).map((f) => ({ ...f, dura: V.dura })) } : r; };
  return [
    o('continua', [[m.grande !== null && m.grande !== undefined, M.classico, 'Jogo grande: o apoio pesa mais.']]),
    o('paraCima', [[perdendo, M.perdendo, 'O placar pede gente na frente.']]),
    o('aperta', [[m.forca > 5 && !vencendo, M.favorito, 'O time é melhor e não está vencendo.']]),
    o('calma', [[m.pressao < 50, M.pressao, 'O time está sentindo a pressão.']]),
    o('fecha', [[vencendo && m.minuto >= 60, M.vencendo, 'Na frente e com pouco tempo.']]),
    ...(vencendo ? [] : [o('acorda', [[perdendo, M.perdendo, 'O time precisa reagir.']])]),
  ];
}
export const falaDaPrelecao = (tom: Prelecao) => P[tom] ?? P.nenhuma;
export const textoDoGrito = (tom: Grito) => G[tom].bom;
export const ESPERA_FALA = FALAS.esperaMinutos;

/** Junta as falas que ainda valem num efeito só. */
export function juntarFalas(falas: { fases: FaseFala[]; desde: number }[], minuto: number): Required<Omit<FaseFala, 'dura'>> | undefined {
  let r: Required<Omit<FaseFala, 'dura'>> | undefined;
  for (const f of falas) { let ate = f.desde; const fase = f.fases.find((x) => minuto < (ate += x.dura)); if (!fase) continue;
    r ??= { pontos: 0, passe: 0, pressao: 1, cansa: 1, cria: 1, cede: 1, cartao: 1 };
    r.pontos += fase.pontos ?? 0; r.passe += fase.passe ?? 0; for (const k of ['pressao', 'cansa', 'cria', 'cede', 'cartao'] as const) r[k] *= fase[k] ?? 1; }
  return r;
}
