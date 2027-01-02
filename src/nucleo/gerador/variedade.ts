/** Elenco pequeno nascia quase todo com o mesmo geral: afasta os jogadores em volta da média do time, sem mudar a média nem a ordem. */
import E from '../../../dados/escala.json';
import { clamp, criarRng, hashString } from '../aleatoriedade/rng';
import { PISO_GERAL } from '../entidades/escala';
import { overallAtributos } from '../entidades/overall';
import type { Jogador } from '../entidades/tipos';
import { recentrar, salarioPorOverall } from './jogador';

const V = E.variedade;
/** `temporada`: só no começo da carreira, para o salário acompanhar o novo geral com a folha do clube igual. */
export function variarElenco(elenco: Jogador[], semente: string, temporada?: number): boolean {
  const l = elenco.filter((j) => j.atr && j.ocultos && !j.emprestimo); if (l.length < V.minimo) return false;
  const antes = l.map((j) => overallAtributos(j.atr, j.posicao)), media = antes.reduce((a, b) => a + b, 0) / l.length, desvio = Math.sqrt(antes.reduce((a, b) => a + (b - media) ** 2, 0) / l.length);
  const iguais = new Map<number, number>(); for (const g of antes) iguais.set(Math.round(g), (iguais.get(Math.round(g)) ?? 0) + 1);
  if (desvio >= V.desvio && (media >= V.ate || Math.max(...iguais.values()) < V.iguais)) return false;
  const rng = criarRng(hashString(`${semente}:variedade`)), estica = clamp(V.desvio / Math.max(0.5, desvio), 1, V.maximo), novo = antes.map((g) => media + (g - media) * estica + rng.normal(0, V.sorteio)), volta = media - novo.reduce((a, b) => a + b, 0) / l.length;
  const folha = l.reduce((s, j) => s + (j.contrato?.salario ?? 0), 0), pesos: number[] = [];
  l.forEach((j, i) => {
    const alvo = clamp(novo[i] + volta, PISO_GERAL + rng.range(0, 1.5), 92), idade = (temporada ?? 0) - j.anoNascimento;
    pesos.push(temporada && j.contrato ? (j.contrato.salario * salarioPorOverall(alvo, idade)) / Math.max(500, salarioPorOverall(antes[i], idade)) : 0);
    recentrar(j.atr, j.posicao, alvo); const teto = Math.ceil(alvo); if (j.ocultos.potencial < teto) { j.ocultos.potencial = teto; if (j.potBase !== undefined) j.potBase = Math.max(j.potBase, teto); j.potEstimado = [Math.max(j.potEstimado[0], teto), Math.max(j.potEstimado[1], teto)]; }
  });
  const soma = pesos.reduce((a, b) => a + b, 0); if (temporada && soma > 0) l.forEach((j, i) => { if (j.contrato) j.contrato.salario = Math.max(500, Math.round((pesos[i] * folha) / soma / 500) * 500); });
  return true;
}
