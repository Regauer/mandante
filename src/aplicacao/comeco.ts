/** Definições de uma carreira nova: quem é o gestor, como joga e como a carreira começa. Os valores ficam em dados/inicio-carreira.json. */
import inicioJson from '../../dados/inicio-carreira.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Tatica } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

export interface PerfilGestor { id: string; nome: string; texto: string; reputacao: number; talentos: Record<string, number>; xp?: number }
export interface EstiloGestor { id: string; nome: string; texto: string; tatica?: Pick<Tatica, 'formacao' | 'mentalidade' | 'pressao' | 'linha' | 'ritmo'> }
export interface Ajuste { id: string; rotulo: string; ajuda: string; opcoes: { nome: string; /** o que acontece de verdade com esta escolha */ explica: string; valores: Partial<ModoJogo> }[] }

const D = inicioJson as unknown as { perfis: PerfilGestor[]; estilos: EstiloGestor[]; aportes: number[]; ajustes: Ajuste[] };
export const PERFIS = D.perfis, ESTILOS = D.estilos, APORTES = D.aportes, AJUSTES = D.ajustes;

/** O que o jogo faz quando o clube gasta mais do que ganha. */
export const OPCOES_DINHEIRO = AJUSTES.find((a) => a.id === 'falencia')!.opcoes;

export const perfilDe = (id?: string) => PERFIS.find((p) => p.id === id);
export const estiloDe = (id?: string) => ESTILOS.find((p) => p.id === id);

/** Qual opção de um ajuste vale neste modo (-1 = valores fora das opções prontas). */
export const opcaoAtual = (a: Ajuste, m: ModoJogo) => a.opcoes.findIndex((o) => (Object.keys(o.valores) as (keyof ModoJogo)[]).every((k) => (o.valores[k] ?? false) === (m[k] ?? false)));

export interface DefinicoesIniciais { perfil: string; estilo: string; comeco: 'escolher' | 'propostas' }

/** Aplica as definições ao mundo recém-criado, antes de assumir um clube. */
export function prepararGestor(jogo: Jogo, d: DefinicoesIniciais) {
  const g = jogo.estado.gestor, p = perfilDe(d.perfil); g.titulosVistos = 0;
  if (p) { g.perfil = p.id; g.reputacao = p.reputacao; g.talentos = { ...p.talentos }; }
  if (estiloDe(d.estilo)?.tatica) g.estilo = d.estilo;
  if (d.comeco === 'propostas') jogo.gerarOfertas(null);
}
