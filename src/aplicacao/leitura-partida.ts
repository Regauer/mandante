/** Leitura do jogo na beira do campo: o que está acontecendo de verdade na partida, em frases curtas, para o gestor decidir o que mudar. */
import type { Jogador, Ordem } from '../nucleo/entidades/tipos';
import type { Motor } from '../nucleo/motor-partidas/motor';
import { valorNaVaga } from '../nucleo/tatica/escalacao';
import { pesoDoDesenho } from '../nucleo/tatica/efeitos';
import { TATICAS_PRONTAS } from '../nucleo/tatica/montagem';
import type { Comando } from './partida-viva';

export interface Leitura { id: string; texto: string; tom: 'bom' | 'ruim' | 'neutro'; peso: number; jogadorId?: string; dica: string; /** O que o auxiliar faria, pronto para valer. */ acao?: Comando[]; fazer?: string; /** Estrelas do auxiliar para perceber isto. */ nivel?: number }
/** O que a tela já mostrou de cada time. */
export interface NumerosDaTela { placar: [number, number]; xg: [number, number]; posse: number; faltas?: Map<string, number> }
const JANELA = 25 * 60;

/** As leituras que mais importam agora, da mais séria para a menos. */
export function lerPartida(motor: Pick<Motor, 'situacao'>, meu: 0 | 1, segundo: number, tela?: NumerosDaTela): Leitura[] {
  const eu = motor.situacao(meu), eles = motor.situacao((1 - meu) as 0 | 1), l: Leitura[] = [], min = segundo / 60, nome = (j: Jogador) => j.apelido; if (min < 12) return [];
  const ordem = (id: string, o: Ordem): Comando => ({ tipo: 'ordem', id, ordem: o }), de = (...pos: string[]) => eu.emCampo.find((p) => pos.includes(p.vaga.pos));
  const troca = (p: (typeof eu.emCampo)[number]): Pick<Leitura, 'acao' | 'fazer'> => { if (eu.subsFeitas >= eu.maxSubs) return {}; const e = eu.banco.filter((j) => (j.posicao === 'GOL') === (p.vaga.pos === 'GOL')).sort((a, b) => valorNaVaga(b, p.vaga.pos) - valorNaVaga(a, p.vaga.pos))[0]; return e ? { acao: [{ tipo: 'troca', sai: p.jogador.id, entra: e.id }], fazer: `Colocar ${e.apelido}` } : {}; };
  const fechar = (k: 0 | 1 | 2): Pick<Leitura, 'acao' | 'fazer'> => { const cs: Comando[] = []; if (k === 1) { const v = de('VOL', 'MC'); if (v) cs.push(ordem(v.jogador.id, { defesa: 'guardar' })); } else { const lat = de(k === 0 ? 'LE' : 'LD'), pon = de(k === 0 ? 'PE' : 'PD'); if (lat && lat.ordem?.movimento !== 'segurar') cs.push(ordem(lat.jogador.id, { movimento: 'segurar' })); if (pon && pon.ordem?.defesa !== 'recompor') cs.push(ordem(pon.jogador.id, { defesa: 'recompor' })); } return cs.length ? { acao: cs, fazer: k === 1 ? 'Fechar o meio' : 'Fechar esse lado' } : {}; };
  const recentes = (c: typeof eu.chegadas) => c.filter((x) => x.t <= segundo && x.t > segundo - JANELA);
  const contra = recentes(eles.chegadas), lado = ([0, 1, 2] as const).map((k) => contra.filter((c) => c.corredor === k).length), pior = lado.indexOf(Math.max(...lado)) as 0 | 1 | 2;
  if (contra.length >= 5 && lado[pior] / contra.length >= 0.5) {
    // a direita de quem ataca é a esquerda de quem defende
    const pos = pior === 0 ? 'LE' : pior === 2 ? 'LD' : 'VOL', dono = eu.emCampo.find((p) => p.vaga.pos === pos) ?? eu.emCampo.find((p) => p.vaga.pos === 'ZAG');
    l.push({ id: `corredor${pior}`, tom: 'ruim', peso: 6 + lado[pior] / contra.length * 3, jogadorId: dono?.jogador.id, texto: `Eles estão entrando ${pior === 1 ? 'pelo meio' : pior === 0 ? 'pela sua esquerda' : 'pela sua direita'}: ${lado[pior]} das últimas ${contra.length} chegadas.`, dica: pior === 1 ? 'Um volante que não sai do lugar costuma fechar esse caminho.' : 'Lateral que fica atrás e ponta que volta para marcar ajudam nesse lado.', nivel: 1, ...fechar(pior) });
  }
  const minhas = recentes(eu.chegadas), bom = ([0, 1, 2] as const).map((k) => minhas.filter((c) => c.corredor === k).length), melhor = bom.indexOf(Math.max(...bom));
  if (minhas.length >= 5 && bom[melhor] / minhas.length >= 0.55) l.push({ id: `bom${melhor}`, tom: 'bom', peso: 3, texto: `Seu time está chegando bem ${melhor === 1 ? 'pelo meio' : melhor === 0 ? 'pela direita' : 'pela esquerda'}: ${bom[melhor]} das últimas ${minhas.length} chegadas.`, dica: 'Vale insistir por ali enquanto eles não ajustam.' });
  for (const p of eu.emCampo) {
    const [g, q] = p.duelos;
    if (q >= 5 && q / (g + q) >= 0.65 && p.nota < 6.5) l.push({ id: `duelo${p.jogador.id}`, tom: 'ruim', peso: 4 + q * 0.4, jogadorId: p.jogador.id, texto: `${nome(p.jogador)} perdeu ${q} de ${g + q} duelos.`, dica: 'Pode ser hora de trocar o jogador ou a função dele.', nivel: 2, ...troca(p) });
    else if (p.nota < 6.5 && p.perdas >= 7 && p.perdas / Math.max(1, p.toques) > 0.34 && p.vaga.pos !== 'GOL') l.push({ id: `perda${p.jogador.id}`, tom: 'ruim', peso: 3 + p.perdas * 0.25, jogadorId: p.jogador.id, texto: `${nome(p.jogador)} já perdeu a bola ${p.perdas} vezes.`, dica: 'Pedir para tocar simples diminui o risco.', nivel: 2, ...(p.ordem?.decisao === 'simples' ? {} : { acao: [ordem(p.jogador.id, { decisao: 'simples' })], fazer: 'Tocar simples' }) });
    if (p.cond < 58 && p.vaga.pos !== 'GOL') l.push({ id: `folego${p.jogador.id}`, tom: 'ruim', peso: 4 + (58 - p.cond) * 0.12, jogadorId: p.jogador.id, texto: `${nome(p.jogador)} está sem fôlego (${p.cond}%).`, dica: 'Não sair do lugar ou ficar atrás cansa menos. A troca resolve de vez.', nivel: 1, ...troca(p) });
    if (p.amarelos && p.vaga.pos !== 'GOL' && ['ZAG', 'VOL', 'LD', 'LE', 'MC'].includes(p.vaga.pos) && min > 40 && q >= 3) l.push({ id: `pendurado${p.jogador.id}`, tom: 'ruim', peso: 4.6, jogadorId: p.jogador.id, texto: `${nome(p.jogador)} tem amarelo e está chegando atrasado.`, dica: 'Mais uma falta e seu time fica com dez.', nivel: 2, ...troca(p) });
    if (p.coladoPor) l.push({ id: `colado${p.jogador.id}`, tom: 'neutro', peso: 5.5, jogadorId: p.jogador.id, texto: `${nome(p.coladoPor)} está colado em ${nome(p.jogador)}.`, dica: 'Quem é seguido pode cair para outro lado e levar o marcador junto.' });
  }
  const media = eu.emCampo.reduce((s, p) => s + p.toques, 0) / Math.max(1, eu.emCampo.length), sumido = eu.emCampo.find((p) => p.vaga.pos === 'ATA' && p.toques < media * 0.45);
  if (sumido && min > 22) l.push({ id: `sumido${sumido.jogador.id}`, tom: 'ruim', peso: 4.2, jogadorId: sumido.jogador.id, texto: `${nome(sumido.jogador)} quase não pega na bola lá na frente.`, dica: 'Ele pode vir buscar o jogo, ou alguém chegar mais perto.', nivel: 3, ...(sumido.ordem?.movimento === 'buscar' ? {} : { acao: [ordem(sumido.jogador.id, { movimento: 'buscar' })], fazer: 'Vir buscar o jogo' }) });
  const colar = (id: string): Pick<Leitura, 'acao' | 'fazer'> => { const m = eu.emCampo.filter((p) => ['VOL', 'MC', 'ZAG', 'LD', 'LE'].includes(p.vaga.pos) && p.ordem?.defesa !== 'marcar').sort((a, b) => b.jogador.atr.marcacao + (b.vaga.pos === 'VOL' ? 10 : 0) - a.jogador.atr.marcacao - (a.vaga.pos === 'VOL' ? 10 : 0))[0]; return m ? { acao: [ordem(m.jogador.id, { defesa: 'marcar', marca: id })], fazer: `${m.jogador.apelido} cola nele` } : {}; };
  const pronta = (desenho: string, muda: Extract<Comando, { tipo: 'tatica' }>['muda']): Pick<Leitura, 'acao' | 'fazer'> => { const p = TATICAS_PRONTAS.find((x) => x.desenho === desenho); return { acao: [{ tipo: 'tatica', muda }, ...(p ? [{ tipo: 'desenho' as const, formacao: p.formacao, posicoes: p.posicoes }] : [])], fazer: p ? `Passar para o ${desenho}` : 'Mudar a postura' }; };
  /** O que o placar, a posse e o número de jogadores pedem. */
  function situacaoDoJogo() {
    const s = tela!.placar[meu] - tela!.placar[1 - meu], xg = tela!.xg[meu], posse = meu === 0 ? tela!.posse : 100 - tela!.posse, t = eu.tatica;
    if (eles.emCampo.length < eu.emCampo.length && t.estilo !== 'pontas') l.push({ id: 'aMais', tom: 'bom', peso: 7, texto: `Eles têm ${eles.emCampo.length}. Dá para abrir o campo.`, dica: 'Jogar pelas pontas e subir o time cansa quem corre com um a menos.', nivel: 2, acao: [{ tipo: 'tatica', muda: { estilo: 'pontas', mentalidade: 'ofensiva' } }], fazer: 'Abrir o campo' });
    if (min > 25 && posse >= 58 && xg < 0.35 * (min / 45) && eles.tatica.linha === 'baixa') { const m = de('MC', 'MEI'); l.push({ id: 'esteril', tom: 'ruim', peso: 5, texto: 'Temos a bola e não entramos na área.', dica: 'O bloco deles está baixo: abrir o campo e pôr mais um na área ajuda.', nivel: 3, acao: [{ tipo: 'tatica', muda: { estilo: 'pontas' } }, ...(m ? [ordem(m.jogador.id, { movimento: 'chegar' })] : [])], fazer: 'Abrir e chegar na área' }); }
    const erradas = eu.emCampo.filter((p) => ['GOL', 'ZAG', 'LD', 'LE', 'VOL'].includes(p.vaga.pos)).reduce((n, p) => n + p.perdas, 0), vol = de('VOL');
    if (min > 20 && eles.tatica.pressao === 'alta' && erradas >= 8 + min / 6 && vol && vol.ordem?.movimento !== 'entreZagueiros') l.push({ id: 'saida', tom: 'ruim', peso: 5.2, texto: 'Não estamos conseguindo sair jogando.', dica: 'Um volante entre os zagueiros dá mais um para sair da pressão.', nivel: 3, acao: [ordem(vol.jogador.id, { movimento: 'entreZagueiros' })], fazer: 'Descer o volante' });
    if (s < 0 && s > -3 && min >= 72 && pesoDoDesenho(t).cria <= 1.1) l.push({ id: 'arriscar', tom: 'ruim', peso: 6.5, texto: `Faltam ${Math.max(1, 90 - Math.floor(min))} minutos e estamos atrás.`, dica: 'Mais gente na frente cria mais, e deixa espaço atrás.', nivel: 4, ...pronta('4-2-4', { mentalidade: 'ofensiva', ritmo: 'rapido' }) });
    if (s === 1 && min >= 78 && t.mentalidade !== 'defensiva') l.push({ id: 'segurar', tom: 'bom', peso: 6, texto: 'Falta pouco. Dá para segurar.', dica: 'Recuar protege a vantagem, mas chama o adversário.', nivel: 4, ...pronta('5-4-1', { mentalidade: 'defensiva', ritmo: 'lento' }) });
    if (min > 35 && xg - tela!.placar[meu] >= 0.9) l.push({ id: 'criando', tom: 'bom', peso: 4.5, texto: 'Estamos criando. A bola é que não entrou.', dica: 'Não mude muito: assim o gol costuma vir.', nivel: 4 });
  }
  const craque = [...eles.emCampo].filter((p) => p.vaga.pos !== 'GOL').sort((a, b) => b.nota - a.nota)[0];
  if (craque && craque.nota >= 7.3 && !craque.coladoPor) l.push({ id: `craque${craque.jogador.id}`, tom: 'ruim', peso: 5 + (craque.nota - 7.3) * 2, jogadorId: craque.jogador.id, texto: `${nome(craque.jogador)} está desequilibrando para eles (nota ${craque.nota.toFixed(1).replace('.', ',')}).`, dica: 'Colar alguém nele resolve, mas abre espaço em outro lugar.', nivel: 3, ...colar(craque.jogador.id) });
  if (tela) situacaoDoJogo();
  // uma de cada tipo: três recados iguais não ajudam ninguém
  const vistos = new Set<string>(), tipo = (id: string) => id.replace(/(corredor|bom|duelo|perda|folego|colado|sumido|craque|pendurado).*/, '$1');
  const saldo = tela ? tela.placar[meu] - tela.placar[1 - meu] : 0, quase = !!tela && tela.xg[1 - meu] < 0.3; // ganhando de três, só fôlego e cartão interessam
  return l.filter((x) => !(saldo >= 3 && x.tom === 'ruim' && !/^(folego|pendurado)/.test(x.id)) && !(quase && x.id.startsWith('corredor'))).sort((a, b) => b.peso - a.peso).filter((x) => { const t = tipo(x.id); if (vistos.has(t) && t !== 'colado') return false; vistos.add(t); return true; });
}
