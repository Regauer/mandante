/** Relatório do próximo adversário. Quanto melhor o auxiliar, mais fundo ele vai: de uma estrela (o básico) a cinco (o ponto fraco e o que fazer). */
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Partida, Posicao } from '../nucleo/entidades/tipos';
import { leituraDoEncaixe } from '../nucleo/tatica/efeitos';
import { NOMES_TATICA, vagasDaTatica, type Vaga } from '../nucleo/tatica/formacoes';
import { setores } from '../nucleo/tatica/montagem';
import type { Titular } from '../nucleo/tatica/escalacao';
import type { Jogo } from './jogo';
import { ehSelecao } from './selecoes';

export interface RelatorioRival {
  nivel: number;
  campeonato: string; fase: string; importancia: { nome: string; valor: number; porque: string };
  formacao: string; titulares: Titular[]; vagas: Vaga[];
  /** O que se sabe, do básico ao fundo. `falta` diz com quantas estrelas aparece o próximo item. */
  itens: { titulo: string; texto: string; tom?: 'bom' | 'ruim' }[];
  falta: { estrelas: number; oque: string } | null;
}
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), virgula = (n: number) => n.toFixed(1).replace('.', ',');
const LADO: Partial<Record<Posicao, string>> = { LD: 'pela direita', PD: 'pela direita', LE: 'pela esquerda', PE: 'pela esquerda' };

/** Ida, volta com a conta pronta ou jogo único. */
function doConfronto(jogo: Jogo, p: Partida, gid: string): string {
  if (p.jogoDeIda) return 'Metade do confronto: a volta decide.'; const ida = jogo.copas.daIda(p); if (!ida) return 'Mata-mata: quem perde está fora.';
  const s = p.mandanteId === gid ? ida[0] - ida[1] : ida[1] - ida[0]; return s === 0 ? 'Tudo igual na ida: quem vencer passa.' : s > 0 ? `Você passa até perdendo por ${s - 1 || 'nenhum'}. Perder por ${s} leva aos pênaltis.`.replace('Você passa até perdendo por nenhum.', 'O empate basta.') : `Precisa vencer por ${-s + 1}. Por ${-s}, pênaltis.`;
}
export function importanciaDoJogo(jogo: Jogo, p: Partida): RelatorioRival['importancia'] {
  const gid = jogo.estado.gestor.clubeId!, valor = jogo.tecnico.importancia(p, gid), classico = jogo.vidaDoClube.classico(p), final = /final/i.test(p.fase ?? '') && !/oitavas|quartas|semi/i.test(p.fase ?? '');
  const nome = final ? 'Vale taça' : valor >= 0.85 ? 'Decisivo' : classico ? 'Clássico' : valor >= 0.6 ? 'Importante' : valor >= 0.4 ? 'Comum' : 'Bom para testar gente';
  const porque = final ? 'Quem vencer levanta o troféu.' : p.fase ? doConfronto(jogo, p, gid) : classico ? 'A torcida e a diretoria cobram mais neste.' : valor >= 0.85 ? 'O resultado mexe direto no seu objetivo.' : valor >= 0.4 ? 'Três pontos que contam na tabela.' : 'Dá para poupar quem está cansado.';
  return { nome, valor, porque };
}

export function relatorioDoRival(jogo: Jogo, p: Partida): RelatorioRival {
  const gid = jogo.estado.gestor.clubeId!, advId = p.mandanteId === gid ? p.visitanteId : p.mandanteId, plano = jogo.tecnico.plano(advId, p), nivel = jogo.comissao.membro('auxiliar').estrelas, meu = jogo.clube(gid), vagas = vagasDaTatica(plano.tatica);
  const eu = jogo.entradaPrevista(gid), minhas = vagasDaTatica(eu.tatica), S = setores(plano.titulares, vagas), M = setores(eu.titulares, minhas), itens: RelatorioRival['itens'] = [], onze = plano.titulares.map((t) => ({ j: t.jogador, pos: vagas[t.vaga].pos, n: overall(t.jogador, vagas[t.vaga].pos) }));
  const feitos = jogo.partidasDoClube(advId).filter((x) => x.jogada && x.placar).slice(-6), gols = (meus: boolean) => media(feitos.map((x) => x.placar![(x.mandanteId === advId) === meus ? 0 : 1]));
  const v = feitos.map((x) => { const d = (x.placar![0] - x.placar![1]) * (x.mandanteId === advId ? 1 : -1); return d > 0 ? 'V' : d < 0 ? 'D' : 'E'; });
  itens.push({ titulo: 'Momento', texto: feitos.length ? `${v.filter((x) => x === 'V').length} ${v.filter((x) => x === 'V').length === 1 ? 'vitória' : 'vitórias'} em ${feitos.length} jogos${nivel >= 3 ? `. Faz ${virgula(gols(true))} e sofre ${virgula(gols(false))} por jogo` : ''}.` : 'Ainda não jogou nesta temporada.', tom: v.filter((x) => x === 'V').length > feitos.length / 2 ? 'ruim' : undefined });
  if (!ehSelecao(advId)) { const a = jogo.sucesso.avisoDoJogo(); if (a) itens.push({ titulo: 'Motivação', texto: a, tom: 'ruim' }); }
  { const J = jogo.tecnico.perfil(advId), usa = J.formacoes.map(([f]) => f), E = NOMES_TATICA.estilo, hoje = plano.tatica.estilo ?? 'equilibrado';
    itens.push({ titulo: 'Jeito de jogar', texto: `${J.nome[0].toUpperCase()}${J.nome.slice(1)}${usa.length > 1 ? `; alterna ${usa.slice(0, -1).join(', ')} e ${usa.at(-1)}` : usa.length ? `, quase sempre no ${usa[0]}` : ''}.${nivel >= 3 ? plano.preparou ? ` Estudou o seu time: hoje deve vir com ${E[hoje].toLowerCase()} e pressão ${plano.tatica.pressao === 'media' ? 'média' : plano.tatica.pressao}.` : (J.tatica.estilo ?? 'equilibrado') !== hoje ? ` Hoje a tendência é outra: ${E[hoje].toLowerCase()}.` : '' : ''}${nivel >= 4 ? ` Se precisar mudar, tenta ${E[J.planoB.tatica.estilo ?? 'equilibrado'].toLowerCase()}.` : ''}`, tom: plano.preparou && nivel >= 3 ? 'ruim' : undefined }); }
  if (nivel >= 2) { const peso = (x: (typeof onze)[number]) => x.n + (x.j.temporada.gols * 1.2 + x.j.temporada.assistencias * 0.8), a = onze.filter((x) => ['ATA', 'PE', 'PD', 'MEI', 'MC'].includes(x.pos)).sort((x, y) => peso(y) - peso(x)).slice(0, 2); itens.push({ titulo: 'Quem decide', texto: `${a.map((x) => `${x.j.apelido} (${x.pos})`).join(' e ')}. Marque o primeiro de perto.` }); }
  if (nivel >= 3) {
    const l: [string, number, number][] = [['ataque', S.ataque, M.defesa], ['meio', S.meio, M.meio], ['defesa', S.defesa, M.ataque]], pior = [...l].sort((x, y) => x[1] - x[2] - (y[1] - y[2]))[0], forte = [...l].sort((x, y) => y[1] - y[2] - (x[1] - x[2]))[0];
    itens.push({ titulo: 'Vantagem', texto: pior[2] - pior[1] >= 2 ? `Seu ${pior[0] === 'ataque' ? 'sistema de defesa' : pior[0] === 'meio' ? 'meio-campo' : 'ataque'} é melhor que o ${pior[0]} deles: ${pior[2]} contra ${pior[1]}.` : 'Nenhum setor com folga: jogo parelho.', tom: pior[2] - pior[1] >= 2 ? 'bom' : undefined });
    if (forte[1] - forte[2] >= 2) itens.push({ titulo: 'Perigo', texto: `O ${forte[0]} deles é ${forte[1]}, e quem o enfrenta no seu time é ${forte[2]}.`, tom: 'ruim' });
  }
  if (nivel >= 4) {
    const fraco = onze.filter((x) => ['ZAG', 'LD', 'LE', 'VOL', 'MC'].includes(x.pos)).sort((x, y) => x.n - y.n)[0], bola = [...onze].sort((x, y) => y.j.atr.bolasParadas - x.j.atr.bolasParadas)[0], zaga = onze.filter((x) => ['ZAG', 'LD', 'LE'].includes(x.pos)), lenta = media(zaga.map((x) => x.j.atr.velocidade)), rapido = [...eu.titulares].map((t) => t.jogador).filter((j) => ['ATA', 'PD', 'PE'].includes(j.posicao)).sort((x, y) => y.atr.velocidade - x.atr.velocidade)[0];
    itens.push({ titulo: 'Ponto fraco', texto: `${fraco.j.apelido}, de ${fraco.pos}, é o mais frágil do time${LADO[fraco.pos] ? `. Ataque ${LADO[fraco.pos] === 'pela direita' ? 'pela sua esquerda' : 'pela sua direita'}` : ''}.`, tom: 'bom' });
    if (rapido && rapido.atr.velocidade - lenta >= 8) itens.push({ titulo: 'Velocidade', texto: `A defesa deles é lenta. ${rapido.apelido} ganha na corrida: peça bola nas costas.`, tom: 'bom' });
    itens.push({ titulo: 'Bola parada', texto: `${bola.j.apelido} bate as faltas${bola.j.atr.bolasParadas >= 75 ? ' e é perigoso: evite faltas perto da área.' : ', sem assustar.'}`, tom: bola.j.atr.bolasParadas >= 75 ? 'ruim' : undefined });
  }
  if (nivel >= 5) { const bons = leituraDoEncaixe(meu.tatica, plano.tatica); itens.push({ titulo: 'Encaixe', texto: bons.length ? bons.map((x) => `${x.bom ? 'A favor' : 'Contra'}: ${x.texto}`).join('. ') + '.' : 'Neutro. Quem errar menos leva.', tom: bons.length ? (bons.filter((x) => x.bom).length >= bons.length / 2 ? 'bom' : 'ruim') : undefined }); }
  const OQUE = ['', '', 'quem decide', 'gols e setores', 'ponto fraco e bola parada', 'encaixe das táticas'];
  return { nivel, campeonato: jogo.copas.nome(p.competicaoId), fase: p.fase ?? `Rodada ${p.rodada}`, importancia: importanciaDoJogo(jogo, p), formacao: plano.tatica.formacao, titulares: plano.titulares, vagas, itens, falta: nivel < 5 ? { estrelas: nivel + 1, oque: OQUE[nivel + 1] } : null };
}
export type { Jogador };
