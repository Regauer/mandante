/** Ordens individuais: o que o treinador pede a cada jogador, com o efeito no motor e na movimentação. */
import dados from '../../../dados/ordens.json';
import type { Jogador, Ordem, Posicao } from '../entidades/tipos';

export type Assunto = 'movimento' | 'decisao' | 'defesa';
export interface EfeitoOrdem { x?: number; xDefesa?: number; lado?: number; recebe?: number; recebeLongo?: number; arrancada?: number; cansa?: number; pressao?: number; passe?: number; acoes?: Record<string, number> }
export interface OpcaoOrdem { id: string; nome: string; texto?: string; ganha?: string; paga?: string; serve?: Posicao[]; motor?: EfeitoOrdem }
export const ORDENS = { movimento: dados.movimento, decisao: dados.decisao, defesa: dados.defesa } as unknown as Record<Assunto, OpcaoOrdem[]>;
export const NOME_ASSUNTO: Record<Assunto, string> = { movimento: 'Com o time atacando', decisao: 'Com a bola no pé', defesa: 'Sem a bola' };
export const MARCACAO = dados.marcacao, RIVAL = dados.rival;

export const opcaoDe = (a: Assunto, o?: Ordem): OpcaoOrdem => ORDENS[a].find((x) => x.id === o?.[a]) ?? ORDENS[a][0];
/** Só o que faz sentido para o lugar dele em campo. */
export const opcoesPara = (a: Assunto, pos: Posicao) => (pos === 'GOL' ? (a === 'decisao' ? ORDENS.decisao.filter((x) => ['normal', 'simples', 'lancar'].includes(x.id)) : []) : ORDENS[a].filter((x) => !x.serve || x.serve.includes(pos)));
export const temOrdem = (o?: Ordem) => !!o && (['movimento', 'decisao', 'defesa'] as const).some((a) => opcaoDe(a, o) !== ORDENS[a][0]);

/** Soma dos três assuntos num efeito só. Sem ordem: undefined, e o jogo fica igual ao de sempre. */
export function efeitoDaOrdem(o?: Ordem): EfeitoOrdem | undefined {
  if (!temOrdem(o)) return undefined;
  const r: Required<EfeitoOrdem> = { x: 0, xDefesa: 0, lado: 0, recebe: 1, recebeLongo: 1, arrancada: 1, cansa: 1, pressao: 1, passe: 0, acoes: {} };
  for (const a of ['movimento', 'decisao', 'defesa'] as const) { const m = opcaoDe(a, o).motor; if (!m) continue; r.x += m.x ?? 0; r.xDefesa += m.xDefesa ?? 0; r.lado += m.lado ?? 0; r.passe += m.passe ?? 0; r.recebe *= m.recebe ?? 1; r.recebeLongo *= m.recebeLongo ?? 1; r.arrancada *= m.arrancada ?? 1; r.cansa *= m.cansa ?? 1; r.pressao *= m.pressao ?? 1; for (const [k, v] of Object.entries(m.acoes ?? {})) r.acoes[k] = (r.acoes[k] ?? 1) * v; }
  return r;
}

/** O preço das ordens dadas a muita gente: multiplica a qualidade das chances que o time cria e cede. */
export function freioDasOrdens(ordens: (Ordem | undefined)[]): { cria: number; cede: number } {
  const F = dados.freio as unknown as Record<string, { cria?: number; cede?: number }>, r = { cria: 1, cede: 1 };
  for (const o of ordens) for (const id of [o?.decisao, o?.defesa]) { const f = id ? F[id] : undefined; if (!f) continue; r.cria *= (f.cria ?? 1) ** 0.1; r.cede *= (f.cede ?? 1) ** 0.1; }
  return r;
}

/** Quanto o jogador serve para uma ordem, de 0 a 100, pelos atributos que ela usa. Ajuda a escolher sem dizer qual é a melhor. */
const USA: Record<string, (keyof Jogador['atr'])[]> = { chegar: ['resistencia', 'finalizacao', 'antecipacao'], construir: ['passe', 'tecnica', 'decisoes'], entreZagueiros: ['passe', 'compostura', 'posicionamento'], pivo: ['forca', 'primeiroToque', 'cabeceio'], area: ['finalizacao', 'cabeceio', 'posicionamento'], cruzarCedo: ['cruzamento', 'visao'], sobra: ['velocidade', 'antecipacao', 'posicionamento'], recompor: ['resistencia', 'marcacao', 'trabalhoEquipe'], ficarNaFrente: ['velocidade', 'aceleracao', 'finalizacao'], segurar: ['posicionamento', 'marcacao'], subir: ['resistencia', 'velocidade', 'cruzamento'], abrir: ['cruzamento', 'velocidade', 'drible'], dentro: ['tecnica', 'passe', 'finalizacao'], buscar: ['primeiroToque', 'passe', 'visao'], costas: ['velocidade', 'aceleracao', 'antecipacao'], simples: ['passe', 'decisoes'], arriscar: ['drible', 'agilidade', 'aceleracao'], lancar: ['passe', 'visao'], chutar: ['finalizacao', 'chuteLonge', 'compostura'], pressionar: ['resistencia', 'agressividade', 'velocidade'], guardar: ['posicionamento', 'concentracao'], marcar: ['marcacao', 'concentracao', 'aceleracao'] };
export function combina(j: Jogador, id: string): number | null { const l = USA[id]; return l ? Math.round(l.reduce((s, a) => s + (j.atr[a] ?? 50), 0) / l.length) : null; }
export const comoCombina = (n: number | null) => (n === null ? null : n >= 72 ? { texto: 'Combina muito com ele', tom: 'pos' } : n >= 58 ? { texto: 'Ele dá conta', tom: '' } : { texto: 'Não é o forte dele', tom: 'neg' });
