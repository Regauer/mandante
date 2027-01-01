/** Pergunta de sim ou não com a cara do jogo, no lugar da janela do Windows. */
import { useEffect, useState } from 'react';

import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
/** Subir um garoto é na hora e não volta: a pergunta já diz quanto custa. */
export const perguntaDeSubir = (jogo: Jogo, j: Jogador) => `Promover ${j.apelido} ao profissional? Ele assina por ${dinheiro(jogo.salarioAoSubir(j))} por mês e não volta para a base.`;
interface Pedido { texto: string; botao: string; perigo?: boolean; responder: (sim: boolean) => void }
export const confirmar = (texto: string, botao = 'Confirmar', perigo = false): Promise<boolean> => new Promise((responder) => window.dispatchEvent(new CustomEvent<Pedido>('confirmar', { detail: { texto, botao, perigo, responder } })));
export function Confirmador() {
  const [p, setP] = useState<Pedido | null>(null);
  useEffect(() => { const f = (e: Event) => setP((e as CustomEvent<Pedido>).detail); window.addEventListener('confirmar', f); return () => window.removeEventListener('confirmar', f); }, []);
  const fim = (sim: boolean) => { p?.responder(sim); setP(null); };
  useEffect(() => { if (!p) return; const t = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fim(false); } }; window.addEventListener('keydown', t, true); return () => window.removeEventListener('keydown', t, true); }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  return p && <div className="veu confirmar" onClick={() => fim(false)}><div className="janela estreita" role="alertdialog" aria-label={p.texto} onClick={(e) => e.stopPropagation()}><p>{p.texto}</p><div className="linha-acoes"><button className={`btn ${p.perigo ? 'perigo' : 'primario'}`} autoFocus onClick={() => fim(true)}>{p.botao}</button><button className="btn" onClick={() => fim(false)}>Voltar</button></div></div></div>;
}
