/** Botão direito em qualquer jogador, clube ou jogo do calendário: os atalhos aparecem ali mesmo. Tudo que está aqui também existe num botão. */
import { comparando, porParaComparar } from './comparar';
import { confirmar, perguntaDeSubir } from './confirmar';
import { marcarGuia } from './guia';
import { useEffect, useRef, useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import type { TipoConversa } from './negociacao';

interface Item { rotulo: string; acao: () => void; perigo?: boolean; motivo?: string }
interface Aberto { x: number; y: number; titulo: string; itens: Item[] }
export interface AcoesDoMenu { ficha: (j: Jogador) => void; conversar: (j: Jogador, tipo: TipoConversa) => void; clube: (id: string) => void; dispensar: (j: Jogador) => void; noMercado: (nome: string) => void; avisar: (t: string) => void; atualizar: () => void }

/** Sobe do ponto clicado até achar de quem se trata. Numa linha com um jogador só, vale a linha toda. */
function alvo(t: Element): { jogador?: string; clube?: string } {
  const direto = t.closest('[data-jogador],[data-clube]'); if (direto) return { jogador: direto.getAttribute('data-jogador') ?? undefined, clube: direto.getAttribute('data-clube') ?? undefined };
  const caixa = t.closest('button, tr, li, article, .cartao, .el-item'); if (!caixa) return {};
  const um = (q: string) => { const l = new Set([...caixa.querySelectorAll(`[data-${q}]`)].map((x) => x.getAttribute(`data-${q}`)!)); return l.size === 1 ? [...l][0] : undefined; };
  return { jogador: um('jogador'), clube: um('clube') };
}

function itensDoJogador(jogo: Jogo, j: Jogador, a: AcoesDoMenu): Item[] {
  const m = jogo.mercado, T = jogo.treino, gid = jogo.estado.gestor.clubeId, meu = j.clubeId === gid, janela = !!m.janelaAtual(), fechada = janela ? undefined : 'A janela está fechada', diz = (r: { motivo: string }) => { a.avisar(r.motivo); a.atualizar(); };
  if (!jogo.estado.jogadores[j.id]) return [{ rotulo: 'Promover ao profissional', acao: () => { void confirmar(perguntaDeSubir(jogo, j), 'Promover').then((s) => { if (s) diz(jogo.promoverDaBase(j.id)); }); } }, { rotulo: j.dePerto ? 'Parar de acompanhar de perto' : 'Acompanhar de perto', acao: () => diz(jogo.vidaDaBase.observar(j.id)) }];
  const lado = { rotulo: comparando(j.id) ? 'Tirar da comparação' : 'Comparar com outro', acao: () => porParaComparar(j.id) };
  if (meu) return [
    { rotulo: 'Abrir ficha', acao: () => a.ficha(j) }, lado,
    { rotulo: 'Renovar contrato', acao: () => a.conversar(j, 'renovacao'), motivo: j.emprestimo ? 'Ele é de outro clube' : jogo.esperaParaRenovar(j) ? `Renovou há pouco: volte em ${jogo.esperaParaRenovar(j)} dias` : undefined },
    j.aprendizado ? { rotulo: 'Interromper o treino', acao: () => { T.parar(j.id); diz({ motivo: `${j.apelido} parou o treino individual.` }); } } : { rotulo: 'Treinar o geral', acao: () => diz(T.comecar(j.id, { foco: 'posicao' })), motivo: T.emCurso().length >= T.vagas() ? 'Sem vaga livre no CT' : undefined },
    { rotulo: m.aVenda(j.id) ? 'Tirar da venda' : 'Pôr à venda', acao: () => { m.alternarAVenda(j.id); diz({ motivo: m.aVenda(j.id) ? `${j.apelido} está à venda.` : `${j.apelido} saiu da lista de vendas.` }); }, motivo: j.emprestimo ? 'Ele é de outro clube' : undefined },
    { rotulo: m.bloqueado(j.id) ? 'Voltar a ouvir propostas' : 'Não ouvir propostas', acao: () => { m.alternarBloqueio(j.id); diz({ motivo: m.bloqueado(j.id) ? `Ninguém mais oferece por ${j.apelido}.` : `${j.apelido} volta a receber propostas.` }); } },
    { rotulo: 'Dispensar…', acao: () => a.dispensar(j), perigo: true }];
  const c = j.clubeId ? jogo.clube(j.clubeId) : null;
  return [
    { rotulo: 'Abrir ficha', acao: () => a.ficha(j) }, lado,
    { rotulo: m.observado(j.id) ? 'Deixar de observar' : 'Observar', acao: () => { m.alternarObservado(j.id); diz({ motivo: m.observado(j.id) ? `${j.apelido} está na sua lista.` : `${j.apelido} saiu da lista.` }); } },
    c ? { rotulo: 'Negociar a compra', acao: () => a.conversar(j, 'compra'), motivo: fechada } : { rotulo: 'Oferecer contrato', acao: () => a.conversar(j, 'livre') },
    ...(c ? [{ rotulo: 'Pedir emprestado', acao: () => a.conversar(j, 'emprestimo'), motivo: fechada }, { rotulo: `Ver o ${c.nomeCurto}`, acao: () => a.clube(c.id) }] : [])];
}
function itensDoClube(jogo: Jogo, id: string, a: AcoesDoMenu): Item[] {
  const c = jogo.clube(id), g = jogo.estado.gestor, segue = (g.clubesSeguidos ?? []).includes(id), meu = id === g.clubeId;
  return [{ rotulo: `Ver o time`, acao: () => a.clube(id) }, ...(meu ? [] : [{ rotulo: segue ? 'Deixar de acompanhar' : 'Acompanhar', acao: () => { const l = g.clubesSeguidos ?? []; g.clubesSeguidos = segue ? l.filter((x) => x !== id) : [...l, id].slice(-8); a.avisar(segue ? `Você deixou de acompanhar o ${c.nomeCurto}.` : `Os jogos do ${c.nomeCurto} aparecem no Início.`); a.atualizar(); } }, { rotulo: 'Ver jogadores no Mercado', acao: () => a.noMercado(c.nomeCurto) }])];
}

export function MenuContexto({ jogo, acoes }: { jogo: Jogo; acoes: AcoesDoMenu }) {
  const [menu, setMenu] = useState<Aberto | null>(null), caixa = useRef<HTMLDivElement>(null), dados = useRef({ jogo, acoes }); dados.current = { jogo, acoes };
  useEffect(() => {
    const abrir = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-jogador],[data-clube]')) marcarGuia('direito');
      const t = e.target as Element; if (t.closest('input, textarea, select')) return; e.preventDefault(); // o menu do Windows teria "Atualizar", que recarrega o jogo
      const { jogo: g, acoes: a } = dados.current, q = alvo(t), j = q.jogador ? g.estado.jogadores[q.jogador] ?? g.base().find((x) => x.id === q.jogador) : undefined;
      if (j) setMenu({ x: e.clientX, y: e.clientY, titulo: j.apelido, itens: itensDoJogador(g, j, a) }); else if (q.clube && g.estado.clubes[q.clube]) setMenu({ x: e.clientX, y: e.clientY, titulo: g.clube(q.clube).nomeCurto, itens: itensDoClube(g, q.clube, a) }); else setMenu(null);
    };
    const fechar = () => setMenu(null), tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && caixa.current) { e.preventDefault(); e.stopImmediatePropagation(); setMenu(null); } };
    window.addEventListener('contextmenu', abrir); window.addEventListener('click', fechar); window.addEventListener('scroll', fechar, true); window.addEventListener('keydown', tecla, true);
    return () => { window.removeEventListener('contextmenu', abrir); window.removeEventListener('click', fechar); window.removeEventListener('scroll', fechar, true); window.removeEventListener('keydown', tecla, true); };
  }, []);
  useEffect(() => { caixa.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(); }, [menu]);
  if (!menu) return null;
  const anda = (e: React.KeyboardEvent) => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); const l = [...caixa.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], i = l.indexOf(document.activeElement as HTMLButtonElement); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus(); };
  return (
    <div ref={caixa} className="menu-contexto" role="menu" aria-label={`Atalhos: ${menu.titulo}`} style={{ left: Math.min(menu.x, window.innerWidth - 270), top: Math.min(menu.y, window.innerHeight - 56 - menu.itens.length * 42) }} onClick={(e) => e.stopPropagation()} onKeyDown={anda}>
      <strong>{menu.titulo}</strong>
      {menu.itens.map((i) => <button key={i.rotulo} role="menuitem" className={i.perigo ? 'perigo' : ''} disabled={!!i.motivo} title={i.motivo} onClick={() => { setMenu(null); i.acao(); }}>{i.rotulo}{i.motivo && <small>{i.motivo}</small>}</button>)}
    </div>
  );
}
