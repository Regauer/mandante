/** Tutorial: um cartão pequeno que pede uma ação, acende o lugar certo e avança sozinho quando a pessoa faz. */
import { useEffect } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { comecarGuia, passoAgora, pularPasso, sairDoGuia } from '../aplicacao/tutorial';
import { toque } from './sons';

const marcas = new Set<string>();
/** A tela avisa o que a pessoa fez. */
export function marcarGuia(id: string) { marcas.add(id); window.dispatchEvent(new CustomEvent('guia-andou')); }
export const secaoDoGuia = (jogo: Jogo, secao: string): string | undefined => passoAgora(jogo, { secao, marcas }).passo?.secao;

export function Guia({ jogo, secao, irPara, atualizar }: { jogo: Jogo; secao: string; irPara: (s: string) => void; atualizar: () => void }) {
  const g = jogo.estado.gestor, { passo, n, total, acabou } = passoAgora(jogo, { secao, marcas });
  useEffect(() => { window.addEventListener('guia-andou', atualizar); return () => window.removeEventListener('guia-andou', atualizar); }, [atualizar]);
  useEffect(() => { if (acabou) { sairDoGuia(jogo); jogo.conquistas.recentes.push({ id: `guia-${jogo.estado.dia}`, nome: 'Pronto para o cargo', descricao: 'Você terminou o tutorial. Agora é com você.', nivel: 'bronze' }); atualizar(); } }, [acabou]); // eslint-disable-line react-hooks/exhaustive-deps
  // acende o alvo do passo, quando ele está na tela
  useEffect(() => { if (!passo?.alvo) return; let e: Element | null = null; const acha = () => { const novo = document.querySelector(passo.alvo!); if (novo !== e) { e?.classList.remove('guia-luz'); e = novo; } if (!e) return; if (!e.classList.contains('guia-luz')) e.classList.add('guia-luz'); const r = e.getBoundingClientRect(), g = document.querySelector('.guia'); if (passo.id === 'direito' && (r.top > innerHeight - 40 || r.bottom < 60)) e.scrollIntoView({ block: 'center' }); g?.classList.toggle('esquerda', passo.id === 'escalar' || (r.right > innerWidth - 420 && r.bottom > innerHeight - 330)); }; acha(); const t = setInterval(acha, 400); return () => { clearInterval(t); e?.classList.remove('guia-luz'); }; }, [passo?.id, secao]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (n) toque('aplicar'); }, [n]);
  if (g.tutorial !== undefined) return secao !== 'painel' ? null : (
    <aside className="guia oferta" role="dialog" aria-label="Tutorial">
      <h3>Quer que eu mostre o jogo?</h3><p>Sem textão: cada passo pede uma ação e avança quando você faz. Dá para sair quando quiser.</p>
      <div className="linha-acoes"><button className="btn primario" onClick={() => { marcas.clear(); comecarGuia(jogo, 'tudo'); irPara('painel'); atualizar(); }}>Mostre tudo</button><button className="btn" onClick={() => { marcas.clear(); comecarGuia(jogo, 'basico'); irPara('painel'); atualizar(); }}>Só o básico</button><button className="btn" onClick={() => { sairDoGuia(jogo); atualizar(); }}>Já sei jogar</button></div>
    </aside>);
  if (!g.guia || !passo) return null; const noLugar = secao === passo.secao || passo.id === 'jogo' || (passo.id === 'direito' && secao !== 'caixa');
  return (
    <aside className={`guia${passo.id === 'rival' ? ' sobre' : ''}`} role="dialog" aria-label="Tutorial">
      <div className="guia-topo"><i><b style={{ width: `${(n / total) * 100}%` }} /></i><span className="mudo">{n + 1} de {total}</span><button className="link" onClick={() => { sairDoGuia(jogo); atualizar(); }}>Sair</button></div>
      <h3>{passo.titulo}</h3><p>{passo.texto}</p>
      <p className="guia-tarefa"><i aria-hidden="true" />{passo.tarefa}</p>
      <div className="linha-acoes">{!noLugar && <button className="btn primario" onClick={() => irPara(passo.secao)}>Me leve lá</button>}<button className="btn" onClick={() => { pularPasso(jogo, passo.id); atualizar(); }}>Pular este passo</button></div>
    </aside>
  );
}
