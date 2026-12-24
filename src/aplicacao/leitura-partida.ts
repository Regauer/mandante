/** Leitura do jogo na beira do campo: o que está acontecendo de verdade na partida, em frases curtas, para o gestor decidir o que mudar. */
import type { Jogador } from '../nucleo/entidades/tipos';
import type { Motor } from '../nucleo/motor-partidas/motor';

export interface Leitura {
  id: string;
  texto: string;
  tom: 'bom' | 'ruim' | 'neutro';
  peso: number;
  jogadorId?: string;
  dica: string;
}
const JANELA = 25 * 60;

/** As leituras que mais importam agora, da mais séria para a menos. */
export function lerPartida(motor: Motor, meu: 0 | 1, segundo: number): Leitura[] {
  const eu = motor.situacao(meu);
  const eles = motor.situacao((1 - meu) as 0 | 1);
  const l: Leitura[] = [];
  const min = segundo / 60;
  const nome = (j: Jogador) => j.apelido;
  if (min < 12) return [];
  const recentes = (c: typeof eu.chegadas) =>
    c.filter((x) => x.t <= segundo && x.t > segundo - JANELA);

  const contra = recentes(eles.chegadas);
  const lado = ([0, 1, 2] as const).map((k) => contra.filter((c) => c.corredor === k).length);
  const pior = lado.indexOf(Math.max(...lado)) as 0 | 1 | 2;

  if (contra.length >= 5 && lado[pior] / contra.length >= 0.5) {
    // a direita de quem ataca é a esquerda de quem defende
    const pos = pior === 0 ? 'LE' : pior === 2 ? 'LD' : 'VOL';
    const dono =
      eu.emCampo.find((p) => p.vaga.pos === pos) ?? eu.emCampo.find((p) => p.vaga.pos === 'ZAG');
    l.push({
      id: `corredor${pior}`,
      tom: 'ruim',
      peso: 6 + (lado[pior] / contra.length) * 3,
      jogadorId: dono?.jogador.id,
      texto: `Eles estão entrando ${
        pior === 1 ? 'pelo meio' : pior === 0 ? 'pela sua esquerda' : 'pela sua direita'
      }: ${lado[pior]} das últimas ${contra.length} chegadas.`,
      dica:
        pior === 1
          ? 'Um volante que não sai do lugar costuma fechar esse caminho.'
          : 'Lateral que fica atrás ou ponta que caça a bola ajudam nesse lado.',
    });
  }

  const minhas = recentes(eu.chegadas);
  const bom = ([0, 1, 2] as const).map((k) => minhas.filter((c) => c.corredor === k).length);
  const melhor = bom.indexOf(Math.max(...bom));

  if (minhas.length >= 5 && bom[melhor] / minhas.length >= 0.55) {
    l.push({
      id: `bom${melhor}`,
      tom: 'bom',
      peso: 3,
      texto: `Seu time está chegando bem ${
        melhor === 1 ? 'pelo meio' : melhor === 0 ? 'pela direita' : 'pela esquerda'
      }: ${bom[melhor]} das últimas ${minhas.length} chegadas.`,
      dica: 'Vale insistir por ali enquanto eles não ajustam.',
    });
  }

  for (const p of eu.emCampo) {
    const [g, q] = p.duelos;
    if (q >= 5 && q / (g + q) >= 0.65) {
      l.push({
        id: `duelo${p.jogador.id}`,
        tom: 'ruim',
        peso: 4 + q * 0.4,
        jogadorId: p.jogador.id,
        texto: `${nome(p.jogador)} perdeu ${q} de ${g + q} duelos.`,
        dica: 'Pode ser hora de tocar simples, trocar a ordem dele ou o jogador.',
      });
    } else if (p.perdas >= 7 && p.perdas / Math.max(1, p.toques) > 0.34 && p.vaga.pos !== 'GOL') {
      l.push({
        id: `perda${p.jogador.id}`,
        tom: 'ruim',
        peso: 3 + p.perdas * 0.25,
        jogadorId: p.jogador.id,
        texto: `${nome(p.jogador)} já perdeu a bola ${p.perdas} vezes.`,
        dica: 'Pedir para tocar simples diminui o risco.',
      });
    }
    if (p.cond < 58 && p.vaga.pos !== 'GOL') {
      l.push({
        id: `folego${p.jogador.id}`,
        tom: 'ruim',
        peso: 4 + (58 - p.cond) * 0.12,
        jogadorId: p.jogador.id,
        texto: `${nome(p.jogador)} está sem fôlego (${p.cond}%).`,
        dica: 'Não sair do lugar ou ficar atrás cansa menos. A troca resolve de vez.',
      });
    }
    if (p.coladoPor) {
      l.push({
        id: `colado${p.jogador.id}`,
        tom: 'neutro',
        peso: 5.5,
        jogadorId: p.jogador.id,
        texto: `${nome(p.coladoPor)} está colado em ${nome(p.jogador)}.`,
        dica: 'Quem é seguido pode cair para outro lado e levar o marcador junto.',
      });
    }
  }

  const media = eu.emCampo.reduce((s, p) => s + p.toques, 0) / Math.max(1, eu.emCampo.length);
  const sumido = eu.emCampo.find((p) => p.vaga.pos === 'ATA' && p.toques < media * 0.45);

  if (sumido && min > 22) {
    l.push({
      id: `sumido${sumido.jogador.id}`,
      tom: 'ruim',
      peso: 4.2,
      jogadorId: sumido.jogador.id,
      texto: `${nome(sumido.jogador)} quase não pega na bola lá na frente.`,
      dica: 'Ele pode vir buscar o jogo, ou alguém chegar mais perto.',
    });
  }
  const craque = [...eles.emCampo]
    .filter((p) => p.vaga.pos !== 'GOL')
    .sort((a, b) => b.nota - a.nota)[0];

  if (craque && craque.nota >= 7.3 && !craque.coladoPor) {
    l.push({
      id: `craque${craque.jogador.id}`,
      tom: 'ruim',
      peso: 5 + (craque.nota - 7.3) * 2,
      jogadorId: craque.jogador.id,
      texto: `${nome(craque.jogador)} está desequilibrando para eles (nota ${craque.nota
        .toFixed(1)
        .replace('.', ',')}).`,
      dica: 'Dá para mandar alguém colar nele, mas abre espaço em outro lugar.',
    });
  }
  return l.sort((a, b) => b.peso - a.peso);
}
