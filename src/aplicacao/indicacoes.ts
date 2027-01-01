/** Quem o clube deveria buscar: a carência mais séria do elenco, o que cabe no dinheiro e quem encaixa no modo de jogo do treinador. */
import estilos from '../../dados/encaixe-estilo.json';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Posicao } from '../nucleo/entidades/tipos';
import { folgaNaFolha } from './lote';
import { dinheiro, type Jogo } from './jogo';

export interface Indicado { j: Jogador; porque: string[]; custo: number; salario: number }
export interface Indicacao { posicao: Posicao; carencia: string; lista: Indicado[] }
const SETOR = (p: Posicao) => (['ZAG', 'LD', 'LE', 'GOL'].includes(p) ? 'defesa' : ['VOL', 'MC', 'MEI'].includes(p) ? 'meio' : 'ataque');

export function indicacoes(jogo: Jogo, posicoes = 3, porPosicao = 3): Indicacao[] {
  const clube = jogo.clubeDoGestor(); if (!clube) return []; const m = jogo.mercado, acaba = jogo.estado.calendario.fimTemporada - jogo.estado.dia < 40, folga = Math.max(0, folgaNaFolha(jogo)) + (acaba ? jogo.elenco(clube.id).filter((j) => !j.emprestimo && j.contrato && j.contrato.fim <= jogo.estado.temporada).reduce((s, j) => s + j.contrato!.salario, 0) : 0), verba = Math.max(0, jogo.verbaRestante()), E = estilos[(clube.tatica.estilo ?? 'equilibrado') as 'posse'], vistos = new Set<string>(), saida: Indicacao[] = [];
  const todos = Object.values(jogo.estado.jogadores).filter((j) => j.clubeId !== clube.id && !j.emprestimo && !(j.contrato && !j.clubeId));
  for (const n of jogo.olheiros.necessidades()) {
    if (saida.length >= posicoes) break; if (vistos.has(n.posicao)) continue; vistos.add(n.posicao);
    const pede = E[SETOR(n.posicao)] as (keyof Jogador['atr'])[], piso = Math.max(n.atual + (n.motivo === 'semReserva' ? -6 : 1), 30), encaixe = (j: Jogador) => pede.reduce((s, a) => s + j.atr[a], 0) / pede.length;
    // primeiro uma peneira barata (nota e idade); o preço, que custa conta, só para quem passou
    const cand = todos.filter((j) => j.posicao === n.posicao && overall(j) >= piso && overall(j) <= clube.reputacao * 0.35 + 62).map((j) => { const o = overall(j), i = jogo.idade(j); return { j, o, i, e: encaixe(j), nota: o + (encaixe(j) - o) * 0.35 + (i <= 24 ? 3 : i <= 28 ? 1 : i >= 33 ? -4 : 0) }; }).sort((a, b) => b.nota - a.nota).slice(0, 70);
    const lista: (Indicado & { nota: number })[] = [];
    for (const c of cand) { if (lista.length >= porPosicao * 3) break; const custo = c.j.clubeId ? m.precoMinimo(c.j) : 0, salario = jogo.demandaSalarial(c.j, clube), falta = Math.max(0, salario - folga); if (custo > verba || falta > clube.financas.limiteFolha * 0.05) continue;
      const porque: string[] = []; const ganho = Math.round(c.o - n.atual); if (ganho > 0) porque.push(`${ganho} ${ganho === 1 ? 'ponto' : 'pontos'} acima do seu`); if (pede.length && c.e >= c.o + 3) porque.push(E.frase); if (c.i <= 22) porque.push('Jovem, ainda cresce'); if (!c.j.clubeId) porque.push('Sem clube: chega de graça'); else if (c.j.contrato && c.j.contrato.fim <= jogo.estado.temporada) porque.push('Contrato acaba neste ano');
      if (!porque.length) porque.push('Cabe no dinheiro e no nível do time'); lista.push({ j: c.j, porque: [...porque.slice(0, 2), ...(falta ? [`Abra ${dinheiro(Math.ceil(falta / 1000) * 1000)} na folha`] : [])], custo, salario, nota: c.nota - (verba ? (custo / verba) * 3 : 0) - (falta ? 4 : 0) }); }
    if (lista.length) saida.push({ posicao: n.posicao, carencia: jogo.olheiros.textoNecessidade(n), lista: lista.sort((a, b) => b.nota - a.nota).slice(0, porPosicao) });
  }
  return saida;
}
