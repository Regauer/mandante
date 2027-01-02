/** Peças dos recados e das notícias: a imagem certa, a etiqueta do assunto e o texto com o que importa em negrito. */
import type { ReactNode } from 'react';
import type { Assunto, Ilustracao } from '../aplicacao/ilustracao';
import type { Jogo } from '../aplicacao/jogo';
import { NOME_POSICAO, type Mensagem } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { Icone } from './icones';
import { LogoCompeticao } from './logo-competicao';

export const ETIQUETA: Record<Assunto, { nome: string; icone: string; tom: 'ouro' | 'azul' | 'verde' | 'vermelho' | 'neutro' }> = {
  premio: { nome: 'Prêmio', icone: 'tabela', tom: 'verde' }, oferta: { nome: 'Oferta', icone: 'negociacoes', tom: 'neutro' }, emprestimo: { nome: 'Empréstimo', icone: 'emprestimos', tom: 'azul' }, lesao: { nome: 'Lesão', icone: 'lesao', tom: 'vermelho' }, conquista: { nome: 'Conquista', icone: 'tabela', tom: 'verde' },
  sorteio: { nome: 'Sorteio', icone: 'tabela', tom: 'azul' }, selecao: { nome: 'Seleção', icone: 'selecao', tom: 'azul' }, diretoria: { nome: 'Diretoria', icone: 'diretoria', tom: 'neutro' }, conversa: { nome: 'Conversa', icone: 'caixa', tom: 'neutro' }, relatorio: { nome: 'Relatório', icone: 'treino', tom: 'neutro' }, mercado: { nome: 'Mercado', icone: 'negociacoes', tom: 'neutro' }, dinheiro: { nome: 'Dinheiro', icone: 'financas', tom: 'verde' }, jogo: { nome: 'Jogo', icone: 'partidas', tom: 'verde' }, recado: { nome: 'Recado', icone: 'caixa', tom: 'neutro' },
};
export const Etiqueta = ({ assunto }: { assunto: Assunto }) => <span className={`etq ${ETIQUETA[assunto].tom}`}>{ETIQUETA[assunto].nome}</span>;

/** Foto do jogador com o escudo de quem fala dele; sem jogador, os escudos; sem escudo, o logo da competição. Nunca fica sem imagem. */
export function Imagem({ jogo, i, tamanho, senao }: { jogo: Jogo; i: Ilustracao; tamanho: number; senao?: ReactNode }) {
  if (i.jogador) { const c = i.clubes[0] ?? (i.jogador.clubeId ? jogo.estado.clubes[i.jogador.clubeId] : undefined); return <span className="img-rec" style={{ width: tamanho, height: tamanho }}><FotoJogador jogo={jogo} j={i.jogador} tamanho={tamanho} />{c && <i style={{ width: tamanho * 0.46, height: tamanho * 0.46 }}><Escudo clube={c} tamanho={Math.round(tamanho * 0.36)} /></i>}</span>; }
  if (i.competicaoId && ['conquista', 'sorteio'].includes(i.assunto)) return <span className="img-rec placa" style={{ width: tamanho, height: tamanho }}><LogoCompeticao jogo={jogo} id={i.competicaoId} tamanho={Math.round(tamanho * 0.72)} /></span>;
  if (i.clubes.length) return <span className="img-rec placa" style={{ width: tamanho, height: tamanho }}>{i.clubes.map((c) => <Escudo key={c.id} clube={c} tamanho={Math.round(tamanho * (i.clubes.length > 1 ? 0.42 : 0.72))} />)}</span>;
  if (i.competicaoId) return <span className="img-rec placa" style={{ width: tamanho, height: tamanho }}><LogoCompeticao jogo={jogo} id={i.competicaoId} tamanho={Math.round(tamanho * 0.72)} /></span>;
  return senao ?? <span className={`img-rec placa ${ETIQUETA[i.assunto].tom}`} style={{ width: tamanho, height: tamanho }}><Icone nome={ETIQUETA[i.assunto].icone} tamanho={Math.round(tamanho * 0.46)} /></span>;
}

const foge = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Dinheiro, porcentagens, prazos, placares, geral, posição e nomes citados saem em negrito. */
const POSICOES_CITADAS = Object.values(NOME_POSICAO).flatMap((n) => [n, n.toLowerCase()]).sort((a, b) => b.length - a.length).join('|');
export function Realce({ texto, nomes = [] }: { texto: string; nomes?: (string | undefined)[] }) {
  const l = nomes.filter((n): n is string => !!n && n.length > 2).sort((a, b) => b.length - a.length).map(foge), r = new RegExp(`(R\\$ [\\d.,]+(?: (?:mil|mi|bi))?|\\d+(?:,\\d+)?%|\\d+(?:,\\d+)? (?:dias?|semanas?|meses|jogos|gols|anos)|\\d+(?:,\\d+)? a \\d+(?:,\\d+)?|\\d{2}\\/\\d{2}|(?:GER|[Gg]eral) \\d+|(?<![\\p{L}])(?:${POSICOES_CITADAS})(?![\\p{L}])${l.length ? `|${l.join('|')}` : ''})`, 'gu');
  return <>{texto.split(r).map((p, k) => (k % 2 ? <strong key={k}>{p}</strong> : p))}</>;
}
/** Parágrafos e listas, como quem escreveu separou. */
export function TextoRecado({ m, i }: { m: Pick<Mensagem, 'texto'>; i: Ilustracao }) {
  const nomes = [i.jogador?.nome, i.jogador?.apelido, ...i.clubes.flatMap((c) => [c.nome, c.nomeCurto])], blocos: { lista: boolean; l: string[] }[] = [];
  for (const x of m.texto.split('\n').map((q) => q.trim()).filter(Boolean)) { const lista = x.startsWith('•'), u = blocos.at(-1), t = lista ? x.slice(1).trim() : x; if (lista && u?.lista) u.l.push(t); else blocos.push({ lista, l: [t] }); }
  return <div className="texto-msg">{blocos.map((b, k) => b.lista ? <ul key={k}>{b.l.map((x, n) => { const p = x.indexOf(':'); return <li key={n}>{p > 0 && p < 60 ? <><strong>{x.slice(0, p)}</strong><span><Realce texto={x.slice(p + 1).trim()} nomes={nomes} /></span></> : <Realce texto={x} nomes={nomes} />}</li>; })}</ul> : <p key={k} className={k === 0 ? 'abre' : ''}><Realce texto={b.l[0]} nomes={nomes} /></p>)}</div>;
}
