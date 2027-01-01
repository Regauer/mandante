/** Por que o time não ganhou, em duas frases: o que mais pesou e o que mais pesou entre as coisas que o técnico controla. Cada motivo vira um tamanho em gols, e assim dá para comparar. */
import type { ResultadoPartida } from '../nucleo/motor-partidas/motor';

interface Motivo { tamanho: number; controla: boolean; frase: string }
const n1 = (v: number) => v.toFixed(1).replace('.', ',');
/** Chance por jogo de um time comum do campeonato. */
const COMUM = 1.15;

export function porQueNaoGanhou(r: ResultadoPartida, meu: 0 | 1, meuId: string, forca: number, nome: (id: string) => string): string[] {
  const eu = r.estat[meu], eles = r.estat[1 - meu], [fiz, levei] = [r.placar[meu], r.placar[1 - meu]]; if (fiz > levei) return [];
  const golsDeles = r.gols.filter((g) => g.clubeId !== meuId), parada = golsDeles.filter((g) => g.bolaParada || g.tipo === 'falta').length, fim = golsDeles.filter((g) => g.minuto > 75), expulso = r.participacoes.find((p) => p.lado === meu && p.vermelho);
  const emCampo = r.participacoes.filter((p) => p.lado === meu && p.minutos >= 60), folego = emCampo.length ? Math.round(emCampo.reduce((s, p) => s + p.condicaoFinal, 0) / emCampo.length) : 100;
  const area = (lado: 0 | 1) => r.eventos.filter((e) => ['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo) && (e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado) === lado && (lado === 0 ? e.x : 11 - e.x) >= 9.5), daArea = area((1 - meu) as 0 | 1);
  const porLado = daArea.reduce((s, e) => { const y = meu === 0 ? 7 - e.y : e.y; s[y < 2.6 ? 0 : y > 4.4 ? 2 : 1]++; return s; }, [0, 0, 0]), pior = porLado[0] >= 3 && porLado[0] >= porLado[2] ? 'pela esquerda' : porLado[2] >= 3 ? 'pela direita' : '';
  const l: Motivo[] = [
    { tamanho: eu.xg - fiz, controla: false, frase: `Criamos para ${n1(eu.xg)} ${eu.xg < 1.95 ? 'gol' : 'gols'} e fizemos ${fiz}. Hoje a bola não entrou.` },
    { tamanho: levei - eles.xg, controla: false, frase: `Eles fizeram ${levei} com chances para ${n1(eles.xg)}. Aproveitaram quase tudo.` },
    { tamanho: (COMUM - eu.xg) * 1.1, controla: true, frase: `Criamos pouco: ${eu.finalizacoes} ${eu.finalizacoes === 1 ? 'chute' : 'chutes'} no jogo todo. Faltou gente chegando na área.` },
    { tamanho: (eles.xg - COMUM) * 1.1, controla: true, frase: daArea.length ? `Demos ${daArea.length} chutes de dentro da área${pior ? `, a maioria ${pior}` : ''}.` : `Demos ${eles.finalizacoes} chutes a eles.` },
    { tamanho: 0.55 * parada, controla: true, frase: parada > 1 ? `${parada} gols deles saíram de bola parada. Vale treinar isso.` : 'Um gol deles saiu de bola parada. Vale treinar isso.' },
    { tamanho: 0.45 * fim.length, controla: true, frase: `O time terminou com ${folego}% de fôlego, e o gol veio aos ${fim[0]?.minuto}. Trocar antes ajuda.` },
    { tamanho: expulso ? 0.018 * Math.max(0, 90 - expulso.minutos) : 0, controla: false, frase: expulso ? `Jogamos ${Math.max(1, 90 - expulso.minutos)} minutos com um a menos, depois da expulsão de ${nome(expulso.jogadorId)}.` : '' },
    { tamanho: -0.09 * (forca + 2), controla: false, frase: fiz === levei ? 'Eles têm mais time. O empate não é ruim.' : 'Eles têm mais time, e isso pesou.' },
  ];
  const vale = l.filter((m) => m.tamanho >= 0.2).sort((a, b) => b.tamanho - a.tamanho), primeiro = vale[0], segundo = vale.find((m) => m.controla && m !== primeiro);
  return [primeiro?.frase, segundo?.frase].filter((x): x is string => !!x);
}
