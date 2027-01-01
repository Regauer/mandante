/** Um time formado no campo, só para olhar ou para clicar: usado na página do time, no pré-jogo e no intervalo. */
import { useRef, type CSSProperties, type ReactNode } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import type { Jogador } from '../nucleo/entidades/tipos';
import type { Vaga } from '../nucleo/tatica/formacoes';
import { FotoJogador } from './foto';
import { parteDoCampo, useMedida } from './medida';
import { semBater } from './sem-bater';

export interface NoCampo { jogador: Jogador; vaga: Vaga; marca?: ReactNode; apagado?: boolean; /** Mostra isto no lugar do geral (a nota do jogo, por exemplo). */ valor?: string }
/** x vai do próprio gol (0) ao ataque (11); y, da direita (0) à esquerda (7). O ataque fica em cima. */
const naTela = (v: Vaga) => ({ left: 50 + (3.5 - v.y) * 12.6, top: 91 - (Math.min(v.x, 9.4) / 9.4) * 81 });

/** Nome que cabe embaixo da foto: "Antônio Cerqueira" vira "A. Cerqueira". */
export const nomeQueCabe = (n: string) => { const p = n.split(' '); return n.length > 11 && p.length > 1 && p[0].length > 2 ? `${p[0][0]}. ${p.slice(1).join(' ')}` : n; };
export function CampoTime({ jogo, time, cor, aoClicar, escolhido, nota = true, rotulo }: { jogo: Jogo; time: NoCampo[]; cor: string; aoClicar?: (j: Jogador) => void; escolhido?: string | null; nota?: boolean; rotulo: string }) {
  const caixa = useRef<HTMLDivElement>(null), medida = useMedida(caixa), baixo = medida.h > 0 && medida.h < 400, ocupa = parteDoCampo(medida, baixo ? 82 : 92, baixo ? 52 : 74);
  const postos = semBater(time.map((x) => naTela(x.vaga)), ocupa.larg, ocupa.alt, (i) => time[i].vaga.pos === 'GOL');
  return (
    <div ref={caixa} className={`campo-time${baixo ? ' baixo' : ''}`} role="group" aria-label={rotulo}>
      <svg viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true"><path d="M2 65H98M26 2V20H74V2M26 128V110H74V128M38 2V8H62V2M38 128V122H62V128" /><rect x="2" y="2" width="96" height="126" rx="2" /><ellipse cx="50" cy="65" rx="13" ry="11" /></svg>
      {time.map(({ jogador: j, vaga, marca, apagado, valor }, i) => {
        const estilo = { left: `${postos[i].left}%`, top: `${postos[i].top}%`, zIndex: Math.round(postos[i].top / 8), '--borda': postos[i].left < 15 ? '10px' : postos[i].left > 85 ? '-10px' : '0px' } as CSSProperties;
        const n = jogo.overallVisto(j, vaga.pos), conteudo = <><span className="ct-foto" style={{ borderColor: cor }}><FotoJogador jogo={jogo} j={j} tamanho={44} />{nota && (valor ? <b className="cm-nota num">{valor}</b> : <b className={`nota ${faixaNota(n)}`}>{n}</b>)}{marca && <i className="ct-marca">{marca}</i>}</span><span className="ct-nome" title={`${vaga.pos}: ${j.nome}`}>{nomeQueCabe(j.apelido)}</span></>;
        const classe = `ct-peca${escolhido === j.id ? ' escolhido' : ''}${apagado ? ' apagado' : ''}`;
        return aoClicar ? <button key={j.id} className={classe} style={estilo} data-jogador={j.id} onClick={() => aoClicar(j)}>{conteudo}</button> : <span key={j.id} className={classe} style={estilo} data-jogador={j.id}>{conteudo}</span>;
      })}
    </div>
  );
}
