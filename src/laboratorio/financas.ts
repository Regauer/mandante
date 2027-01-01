// Laboratório: saúde financeira por divisão ao longo das temporadas (pacote real, sem gestor).
import { Jogo } from '../aplicacao/jogo';
import { lerPacote } from './pacote';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { folhaSalarial, receitaMensalBase } from '../nucleo/gerador/universo';

const temporadas = Number(process.argv[2] ?? 2);
const modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!;
// `br` no fim: só os clubes do Brasil, para medir várias temporadas em poucos minutos
const inteiro = lerPacote(), pacote = process.argv[3] === 'br' ? { ...inteiro, competicoes: inteiro.competicoes.filter((c) => !(c as { nomePais?: string }).nomePais), clubesReais: inteiro.clubesReais?.filter((c) => !c.nacionalidade) } : inteiro;
const jogo = Jogo.novo(pacote, 99, 'Lab', modo);
jogo.escolherClube(jogo.estado.competicoes['nac-b'].clubes[5]);
const relatorio = () => {
  const grupos = new Map<string, number[][]>();
  for (const c of Object.values(jogo.estado.clubes)) {
    const comp = jogo.estado.competicoes[c.divisaoId];
    const k = comp.grupo ? 'Série D' : comp.nomeCurto;
    const l = grupos.get(k) ?? []; grupos.set(k, l);
    l.push([c.financas.saldo, receitaMensalBase(c, comp), folhaSalarial(jogo.elenco(c.id)), c.nivelTreino]);
  }
  for (const [k, l] of grupos) {
    const med = (i: number) => l.reduce((s, x) => s + x[i], 0) / l.length;
    console.log(`  ${k.padEnd(9)} saldo méd ${(med(0) / 1e6).toFixed(1).padStart(6)} mi · receita/mês ${(med(1) / 1e6).toFixed(2)} mi · folha/mês ${(med(2) / 1e6).toFixed(2)} mi · CT ${med(3).toFixed(0)} · no vermelho ${Math.round(l.filter((x) => x[0] < 0).length / l.length * 100)}%`);
  }
};
console.log('Início'); relatorio();
for (let t = 0; t < temporadas; t++) {
  const ano = jogo.estado.temporada;
  let seg = 0;
  while (jogo.estado.temporada === ano && seg++ < 100000) {
    const p = jogo.continuar();
    if (p.tipo === 'jogo') jogo.jogarDia();
    else if (p.tipo === 'desempregado') jogo.escolherClube(jogo.estado.gestor.ofertas[0]);
  }
  console.log(`Depois de ${ano}`); relatorio();
}
