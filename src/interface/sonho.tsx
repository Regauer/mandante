/** O sonho da carreira: escolher um entre três e ver quanto falta. */
import { useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { Ajuda } from './dicas';
import { Icone } from './icones';
import { toque } from './sons';

export function SonhoDaCarreira({ jogo, atualizar, compacto }: { jogo: Jogo; atualizar: () => void; compacto?: boolean }) {
  const M = jogo.memoria, s = M.sonho, [trocando, setTrocando] = useState(false), feitos = jogo.estado.gestor.sonhosFeitos?.length ?? 0;
  if (s && !trocando) return (
    <section className={compacto ? 'sonho compacto' : 'bloco sonho'}>
      <span className="sonho-icone"><Icone nome={s.icone} tamanho={compacto ? 24 : 34} /></span>
      <div><small className="mudo">Sonho da carreira</small><strong>{s.nome}</strong><span>{s.texto}</span><div className="barra gorda" title={`${s.feito} de ${s.alvo}`}><span style={{ width: `${(s.feito / s.alvo) * 100}%` }} /></div></div>
      <b className="num">{s.feito.toLocaleString('pt-BR')}/{s.alvo.toLocaleString('pt-BR')}{s.conta === 'vendaDaBaseMi' ? ' mi' : ''}</b>
      {!compacto && <button className="link" onClick={() => setTrocando(true)}>Trocar</button>}
    </section>);
  if (compacto) return null;
  return (
    <section className="bloco sonho-escolha">
      <div className="cabecalho"><h2 style={{ margin: 0 }}>{feitos ? 'Qual é o próximo sonho?' : 'Qual é o sonho da sua carreira?'} <Ajuda>Vale por muitas temporadas e segue com você se trocar de clube. Realizar dá fama e muita experiência.</Ajuda></h2><button className="link" onClick={() => { M.outrasOpcoes(); atualizar(); }}>Ver outros</button></div>
      <div className="sonho-cartas">{M.opcoesDeSonho().map((x) => <button key={x.id} onClick={() => { M.sonhar(x.id); setTrocando(false); toque('aplicar'); atualizar(); }}><span className="sonho-icone"><Icone nome={x.icone} tamanho={34} /></span><strong>{x.nome}</strong><span>{x.texto}</span></button>)}</div>
      {s && <button className="link" onClick={() => setTrocando(false)}>Ficar com {s.nome}</button>}
    </section>
  );
}
