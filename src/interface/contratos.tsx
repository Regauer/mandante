/** Contratos no fim: um jogador por linha, com o que ele representa e as três respostas possíveis. Avisar que não renova pede confirmação. */
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import { notaMedia } from './cartao-jogador';
import { FotoJogador } from './foto';

export function ContratosNoFim({ jogo, aoRenovar, aoVer, aoMudar, aoFechar }: { jogo: Jogo; aoRenovar: (j: Jogador) => void; aoVer: (j: Jogador) => void; aoMudar: (texto: string) => void; aoFechar: () => void }) {
  const C = jogo.contratos, [confirma, setConfirma] = useState<Jogador | null>(null), pend = new Set(C.pendentes().map((j) => j.id)), l = C.vencendo().sort((a, b) => Number(pend.has(b.id)) - Number(pend.has(a.id)));
  return (
    <div className="veu" onClick={aoFechar}><div className="janela contratos-fim" role="dialog" aria-label="Contratos que acabam neste ano" onClick={(e) => e.stopPropagation()}>
      <header><h2>Contratos que acabam em {jogo.estado.temporada}</h2><button className="btn" onClick={aoFechar} aria-label="Fechar">✕</button></header>
      {confirma ? <div className="contratos-confirma"><FotoJogador jogo={jogo} j={confirma} tamanho={110} /><div><h3>Avisar {confirma.apelido} que ele não vai ficar?</h3><p>Ele joga até o fim do ano e sai de graça. De julho em diante, pode assinar com outro clube. A moral dele cai.</p><div className="linha-acoes"><button className="btn perigo" onClick={() => { aoMudar(C.dispensar(confirma.id).motivo); setConfirma(null); }}>Avisar que não renova</button><button className="btn" onClick={() => setConfirma(null)}>Voltar</button></div></div></div>
        : l.length === 0 ? <p className="vazio">Nenhum contrato acaba neste ano.</p> : <ul>{l.map((j) => { const o = Math.round(overall(j)), x = C.leitura(j), nota = notaMedia(j), pre = jogo.pre.de(j.id), nao = C.naoRenova(j); return (
          <li key={j.id} className={pend.has(j.id) ? 'pendente' : ''}>
            <button className="contratos-quem" onClick={() => aoVer(j)}><FotoJogador jogo={jogo} j={j} tamanho={58} /><b className={`nota ${faixaNota(o)}`}>{o}</b><span><strong>{j.apelido}</strong><small>{j.posicao}, {jogo.idade(j)} anos{x.naPosicao > 0 && `, ${x.naPosicao}º de ${x.opcoes} na posição`}</small></span></button>
            <span className="contratos-dado"><b>{dinheiro(j.contrato!.salario)}</b><small>por mês</small></span><span className="contratos-dado"><b>{j.temporada.jogos} {j.temporada.jogos === 1 ? 'jogo' : 'jogos'}</b><small>{nota ? `nota ${nota.toFixed(2).replace('.', ',')}` : 'sem nota'}</small></span>
            <span className="contratos-acoes">{pre ? <em>Já assinou com o {jogo.clube(pre.paraId).nomeCurto}</em> : nao ? <><em>Não fica</em><button className="btn" onClick={() => aoMudar(C.voltarAtras(j.id).motivo)}>Voltar atrás</button></> : <><button className="btn primario" onClick={() => aoRenovar(j)}>Renovar</button><button className="btn" onClick={() => setConfirma(j)}>Não renovar</button>{pend.has(j.id) ? <button className="link" title="O aviso volta em 45 dias" onClick={() => { C.adiar(j.id); aoMudar(''); }}>Decidir depois</button> : <em>Adiado</em>}</>}</span>
          </li>); })}</ul>}
    </div></div>
  );
}
