/**
 * Olheiros: descobrem quais posições o time mais precisa e dão nota a quem pode resolver.
 * Funções puras; os parâmetros vêm de dados/olheiros.json.
 */
import type { Jogador, Posicao } from '../entidades/tipos';
import { valorNaVaga } from '../tatica/escalacao';

export interface PerfilBusca { id: string; nome: string; idade: [number, number]; pesoGeral: number; pesoPotencial: number; pesoPreco: number; difMax: number; /** Procura potencial em qualquer posição: quanto o teto tem de passar do time e do nível de hoje. */ reserva?: boolean; joia?: { acimaDoTime: number; folga: number } }
export interface NivelOlheiro { nivel: number; nome: string; achados: number; inicio: number; erro: number; salario: number; /** Até onde ele viaja atrás de joias. */ alcance: 'pais' | 'continente' | 'mundo'; /** Chance de notar cada joia numa semana. */ faro: number; /** Largura da faixa de potencial que ele entrega. */ margem: number }
export interface RegrasOlheiros {
  banco: { abaixo: number; longe: number; perto: number; aceita: number; preco: number; idade: number; porAno: number }; maximo: number; diasEntreRelatorios: number; validade: number; maxAchados: number; niveis: NivelOlheiro[]; nivelPorReputacao: number[]; alcances: Record<string, string>; /** Ajuste para o mundo inventado, onde ninguém conhece os jogadores. */ desconhecido: { mais: number; erro: number; margem: number; faro: number; dias: number; guarda: number; joias: number }; perfis: PerfilBusca[] }

export type MotivoNecessidade = 'vazio' | 'semReserva' | 'fraco' | 'idade';
export interface Necessidade { posicao: Posicao; urgencia: number; motivo: MotivoNecessidade; /** força de quem joga ali hoje */ atual: number; /** força média do time */ media: number }

/** Posições em ordem de urgência: sem titular, sem reserva, titular abaixo do time ou já veterano. */
export function necessidades(elenco: Jogador[], vagas: Posicao[], idade: (j: Jogador) => number): Necessidade[] {
  const usados = new Set<string>(), titulares: { pos: Posicao; j: Jogador | null; v: number }[] = [];
  const escolher = (pos: Posicao, serve: (j: Jogador) => boolean) => {
    let melhor: Jogador | null = null, v = 0;
    for (const j of elenco) { if (usados.has(j.id) || !serve(j)) continue; const x = valorNaVaga(j, pos); if (x > v) { v = x; melhor = j; } }
    if (melhor) { usados.add(melhor.id); titulares.push({ pos, j: melhor, v }); }
    return !!melhor;
  };
  // cada um na sua posição primeiro; só depois se cobre buraco com quem sobrou (um ponta direita não vira esquerda e deixa a direita vazia)
  const semDono = [...vagas].filter((pos) => !escolher(pos, (j) => j.posicao === pos)).filter((pos) => !escolher(pos, (j) => (j.secundarias[pos] ?? 0) >= 75));
  for (const pos of semDono) if (!escolher(pos, () => true)) titulares.push({ pos, j: null, v: 0 });
  const media = titulares.reduce((s, t) => s + t.v, 0) / Math.max(1, titulares.length), saida = new Map<Posicao, Necessidade>();
  for (const t of titulares) {
    const naoNatural = !t.j || (t.j.posicao !== t.pos && (t.j.secundarias[t.pos] ?? 0) < 75);
    const quantos = elenco.filter((j) => j.posicao === t.pos || (j.secundarias[t.pos] ?? 0) >= 75).length, precisa = vagas.filter((p) => p === t.pos).length;
    let motivo: MotivoNecessidade = 'fraco', urgencia = Math.max(0, media - t.v) * 1.5;
    if (naoNatural) { motivo = 'vazio'; urgencia += 14; }
    else if (quantos <= precisa) { motivo = 'semReserva'; urgencia += 7; }
    else if (t.j && idade(t.j) >= 33 && urgencia < 4) { motivo = 'idade'; urgencia += Math.min(7, 4 + (idade(t.j) - 33) * 0.6); }
    const n: Necessidade = { posicao: t.pos, urgencia, motivo, atual: t.v, media }, antes = saida.get(t.pos);
    if (!antes || antes.urgencia < urgencia) saida.set(t.pos, n);
  }
  return [...saida.values()].sort((a, b) => b.urgencia - a.urgencia);
}

/** Nota de um candidato para a missão (maior = melhor indicação); null = não serve. */
export function notaCandidato(c: { geral: number; potencial: number; idade: number; dificuldade: number; preco: number }, alvo: number, verba: number, p: PerfilBusca): number | null {
  if (c.idade < p.idade[0] || c.idade > p.idade[1] || c.dificuldade > p.difMax) return null;
  const caro = verba > 0 ? c.preco / verba : c.preco > 0 ? 3 : 0;
  if (p.pesoPreco > 0 && caro > 2) return null;
  // quem é pior que o titular de hoje não resolve o problema, a não ser que seja promessa
  if (p.pesoGeral >= 1 && c.geral < alvo - 1) return null;
  if (p.pesoGeral < 1 && c.potencial < alvo) return null;
  return (c.geral - alvo) * p.pesoGeral + (c.potencial - alvo) * p.pesoPotencial - Math.min(2, caro) * 6 * p.pesoPreco - c.dificuldade;
}
