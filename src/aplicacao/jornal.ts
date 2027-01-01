/** As notícias do jornal, montadas do que aconteceu no mundo: jogos, mercado, tabela, taças, lesões e recados da imprensa. */
import { overall } from '../nucleo/entidades/overall';
import type { Partida } from '../nucleo/entidades/tipos';
import { ilustrar, type Ilustracao } from './ilustracao';
import { dinheiro, type Jogo } from './jogo';

export type Caderno = 'jogos' | 'mercado' | 'clube' | 'mundo';
export interface Noticia { id: string; dia: number; caderno: Caderno; titulo: string; texto: string; peso: number; meu: boolean; il: Ilustracao; partidaId?: string }
const FORA = /^(Mercado: |Você chegou|O mundo do futebol|Sistema|Marca|Desafio)|nível \d/i, BOATO = /de olho em|na mira|Bastidores|Esfriou/;

export function noticias(jogo: Jogo): Noticia[] {
  const e = jogo.estado, meu = e.gestor.clubeId, hoje = e.dia, l: Noticia[] = [], liga = meu ? jogo.competicaoDoClube(meu) : null, daLiga = new Set(liga?.clubes ?? []);
  const dela = (id?: string | null) => (id ? daLiga.has(id) : false), minha = (p: Partida) => p.mandanteId === meu || p.visitanteId === meu;
  // seus últimos jogos, com quem decidiu
  for (const p of e.partidas.filter((x) => x.jogada && x.placar && minha(x) && hoje - x.dia <= 45).slice(-8)) {
    const casa = p.mandanteId === meu, [a, b] = casa ? p.placar! : [p.placar![1], p.placar![0]], eu = jogo.clube(meu!), adv = jogo.clube(casa ? p.visitanteId : p.mandanteId), meus = (p.gols ?? []).filter((g) => g.clubeId === meu && g.tipo !== 'contra'), conta = new Map<string, number>(); for (const g of meus) conta.set(g.jogadorId, (conta.get(g.jogadorId) ?? 0) + 1);
    const [heroi, gols] = [...conta].sort((x, y) => y[1] - x[1])[0] ?? [], j = heroi ? e.jogadores[heroi] : undefined, passou = p.vencedorId === meu && a === b;
    const titulo = a > b ? (j && gols! >= 2 ? `${j.apelido} marca ${gols} e ${eu.nomeCurto} vence o ${adv.nomeCurto}` : a - b >= 3 ? `${eu.nomeCurto} goleia o ${adv.nomeCurto}: ${a} a ${b}` : `${eu.nomeCurto} vence o ${adv.nomeCurto} por ${a} a ${b}`) : a === b ? `${passou ? `${eu.nomeCurto} passa nos pênaltis contra o ${adv.nomeCurto}` : `${eu.nomeCurto} e ${adv.nomeCurto} empatam em ${a} a ${b}`}` : `${adv.nomeCurto} bate o ${eu.nomeCurto} por ${b} a ${a}`;
    l.push({ id: `j${p.id}`, dia: p.dia, caderno: 'jogos', meu: true, partidaId: p.id, peso: 6 + (p.fase ? 2 : 0) + Math.min(2, Math.abs(a - b) * 0.5), titulo, texto: `${jogo.copas.nome(p.competicaoId)}${p.fase ? `, ${p.fase}` : ''}.${conta.size ? ` Gols: ${[...conta].map(([id, n]) => `${e.jogadores[id]?.apelido ?? 'jogador'}${n > 1 ? ` (${n})` : ''}`).join(', ')}.` : ''}`, il: { jogador: a >= b ? j : undefined, clubes: [adv], competicaoId: p.competicaoId, assunto: 'jogo' } });
  }
  // a rodada da liga: o placar que chamou atenção e quem lidera
  if (liga) {
    const jogadas = e.partidas.filter((p) => p.competicaoId === liga.id && p.jogada && p.placar), rodadas = [...new Set(jogadas.map((p) => p.rodada))].sort((a, b) => b - a).slice(0, 3);
    for (const [k, r] of rodadas.entries()) {
      const ps = jogadas.filter((p) => p.rodada === r && !minha(p)), x = ps.sort((a, b) => Math.abs(b.placar![0] - b.placar![1]) - Math.abs(a.placar![0] - a.placar![1]) || b.placar![0] + b.placar![1] - a.placar![0] - a.placar![1])[0]; if (!x) continue;
      const m = jogo.clube(x.mandanteId), v = jogo.clube(x.visitanteId), [a, b] = x.placar!, dia = Math.max(...ps.map((p) => p.dia));
      l.push({ id: `r${liga.id}${r}`, dia, caderno: 'jogos', meu: false, partidaId: x.id, peso: 3, titulo: `${m.nomeCurto} ${a} x ${b} ${v.nomeCurto}`, texto: `O placar da rodada ${r} da ${liga.nomeCurto}.`, il: { clubes: [m, v], competicaoId: liga.id, assunto: 'jogo' } });
      if (k === 0 && r > 2) { const t = jogo.tabela(liga.id), c = jogo.clube(t[0].clubeId); l.push({ id: `t${liga.id}${r}`, dia, caderno: 'jogos', meu: c.id === meu, peso: 4, titulo: `${c.nomeCurto} lidera a ${liga.nomeCurto}`, texto: `São ${t[0].pontos} pontos em ${t[0].jogos} jogos, ${t[0].pontos - t[1].pontos ? `${t[0].pontos - t[1].pontos} à frente do ${jogo.clube(t[1].clubeId).nomeCurto}` : `empatado com o ${jogo.clube(t[1].clubeId).nomeCurto}`}.`, il: { clubes: [c], competicaoId: liga.id, assunto: 'jogo' } }); }
    }
    for (const j of liga.clubes.flatMap((id) => jogo.elenco(id))) if (j.lesaoDias >= 14 && overall(j) >= 72) l.push({ id: `l${j.id}`, dia: hoje - 1, caderno: j.clubeId === meu ? 'clube' : 'mundo', meu: j.clubeId === meu, peso: j.clubeId === meu ? 5 : 2, titulo: `${jogo.clube(j.clubeId!).nomeCurto} perde ${j.apelido} por ${j.lesaoDias} dias`, texto: `${j.lesaoNome ?? 'Lesão'}. Volta em cerca de ${Math.ceil(j.lesaoDias / 7)} semanas.`, il: { jogador: j, clubes: [jogo.clube(j.clubeId!)], assunto: 'lesao' } });
  }
  // negócios fechados: os seus, os da sua liga e os caros do mundo
  for (const t of (e.transferencias ?? []).filter((x) => hoje - x.dia <= 90).slice(0, 200)) {
    const de = t.deId ? e.clubes[t.deId] : null, para = e.clubes[t.paraId], j = e.jogadores[t.jogadorId], eu = t.paraId === meu || t.deId === meu; if (!para) continue; const peso = (eu ? 6 : dela(t.paraId) || dela(t.deId) ? 3 : 0) + (t.valor >= 150e6 ? 3 : t.valor >= 50e6 ? 2 : t.valor >= 15e6 ? 1 : 0) + (t.geral >= 82 ? 2 : t.geral >= 76 ? 1 : 0); if (peso < 2) continue;
    const nome = j?.apelido ?? t.nome; l.push({ id: `t${t.dia}${t.jogadorId}`, dia: t.dia, caderno: 'mercado', meu: eu, peso, titulo: de ? `${nome} troca o ${de.nomeCurto} pelo ${para.nomeCurto}` : `${para.nomeCurto} contrata ${nome}`, texto: `${t.posicao}, geral ${t.geral}. ${t.valor ? `Negócio de ${dinheiro(t.valor)}.` : 'Chegou de graça.'}`, il: { jogador: j, clubes: [para], assunto: 'mercado', valor: t.valor ? dinheiro(t.valor) : undefined } });
  }
  // boatos: só os que interessam, com a foto de quem está sendo sondado
  for (const r of (e.rumores ?? []).filter((x) => hoje - x.dia <= 25)) {
    const j = e.jogadores[r.jogadorId], c = e.clubes[r.clubeId]; if (!j?.clubeId || !c || j.clubeId === c.id || c.id === meu) continue; const eu = j.clubeId === meu, peso = (eu ? 5 : 0) + (dela(j.clubeId) || dela(c.id) ? 1.5 : 0) + (overall(j) >= 80 ? 1.5 : overall(j) >= 75 ? 0.5 : 0); if (peso < 1.5) continue;
    l.push({ id: `b${r.id}`, dia: r.dia, caderno: 'mercado', meu: eu, peso, titulo: `${c.nomeCurto} de olho em ${j.apelido}`, texto: `Boato. ${eu ? 'Ele joga com você' : `Ele joga no ${jogo.clube(j.clubeId).nomeCurto}`}, e o negócio giraria em torno de ${dinheiro(r.preco)}.`, il: { jogador: j, clubes: [c], assunto: 'mercado', valor: dinheiro(r.preco) } });
  }
  // o que a imprensa e o clube contaram: sorteios, taças, convocações
  for (const m of e.caixa.filter((x) => (x.tipo === 'imprensa' || (x.tipo === 'sistema' && !x.importante)) && !x.acao && hoje - x.dia <= 120).slice(-160)) {
    if (FORA.test(m.titulo) || BOATO.test(m.titulo)) continue; const il = ilustrar(jogo, m); if (il.assunto === 'mercado' && il.jogador && l.some((n) => n.caderno === 'mercado' && n.il.jogador === il.jogador)) continue; if (/clássico/i.test(m.titulo) && l.some((n) => n.caderno === 'jogos' && n.meu && n.dia === m.dia)) continue;
    const eu = m.tipo === 'sistema' || /seu (time|clube)/i.test(m.texto); if (!il.jogador && !il.clubes.length && !il.competicaoId && meu && eu) il.clubes = [jogo.clube(meu)];
    l.push({ id: `i${m.id}`, dia: m.dia, caderno: il.assunto === 'mercado' ? 'mercado' : eu ? 'clube' : 'mundo', meu: eu, peso: il.assunto === 'premio' ? 6 : ['conquista', 'sorteio', 'selecao'].includes(il.assunto) ? 4 : 2, titulo: m.titulo, texto: m.texto.split('\n')[0], il });
  }
  return l.sort((a, b) => b.dia - a.dia || b.peso - a.peso);
}
/** Os maiores negócios da temporada no mundo, e quem mais marcou na sua liga. */
export function maioresNegocios(jogo: Jogo, n = 5) { return [...(jogo.estado.transferencias ?? [])].filter((t) => t.valor > 0 && jogo.estado.dia - t.dia <= 200 && jogo.estado.clubes[t.paraId]).sort((a, b) => b.valor - a.valor).slice(0, n); }
export function artilheirosDaLiga(jogo: Jogo, n = 5) { const c = jogo.clubeDoGestor(); return c ? jogo.premios.lideres(jogo.competicaoDoClube(c.id).id, 'gols', n) : []; }
