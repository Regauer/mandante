/** Contratos no fim: marque quem fica, veja quanto a folha sobe e renove todos de uma vez pelo que pedem. Clicar em "Conversar" tenta pagar menos. */
import { useMemo, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { folgaNaFolha, renovarVarios, sugeridos, termosDe } from '../aplicacao/lote';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { notaMedia } from './cartao-jogador';
import { FotoJogador } from './foto';

export function ContratosNoFim({ jogo, aoRenovar, aoVer, aoMudar, aoFechar }: { jogo: Jogo; aoRenovar: (j: Jogador) => void; aoVer: (j: Jogador) => void; aoMudar: (texto: string) => void; aoFechar: () => void }) {
  const C = jogo.contratos, [versao, setVersao] = useState(0), pend = new Set(C.pendentes().map((j) => j.id)), l = C.vencendo().sort((a, b) => Number(pend.has(b.id)) - Number(pend.has(a.id)) || overall(b) - overall(a));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const termos = useMemo(() => new Map(l.map((j) => [j.id, termosDe(jogo, j)])), [versao, l.length]), [marcados, setMarcados] = useState(() => sugeridos(jogo, l.map((j) => termosDe(jogo, j)).filter((t) => pend.has(t.j.id)))), [aviso, setAviso] = useState(''), [confirma, setConfirma] = useState<Jogador[] | null>(null);
  const quem = l.filter((j) => marcados.has(j.id)), renovaveis = quem.filter((j) => termos.get(j.id)?.pode), sobe = renovaveis.reduce((s, j) => s + termos.get(j.id)!.mais, 0), folha = folhaSalarial(jogo.elenco(jogo.estado.gestor.clubeId!)), limite = jogo.clubeDoGestor()!.financas.limiteFolha, cabe = sobe <= folgaNaFolha(jogo);
  const marcar = (id: string) => setMarcados((m) => { const n = new Set(m); if (!n.delete(id)) n.add(id); return n; }), depois = (t: string) => { setAviso(t); setMarcados(new Set()); setVersao((v) => v + 1); aoMudar(t); };
  const renovar = () => { const r = renovarVarios(jogo, renovaveis.map((j) => j.id)); depois(`${r.feitos.length} ${r.feitos.length === 1 ? 'contrato renovado' : 'contratos renovados'}.${r.falhas.length ? ` Ficaram de fora: ${r.falhas.map((f) => `${f.j.apelido} (${f.motivo.toLowerCase().replace(/\.$/, '')})`).join(', ')}.` : ''}`); };
  return (
    <div className="veu" onClick={aoFechar}><div className="janela contratos-fim" role="dialog" aria-label="Contratos que acabam neste ano" onClick={(e) => e.stopPropagation()}>
      <header><h2>Contratos que acabam em {jogo.estado.temporada}</h2><button className="janela-fechar" onClick={aoFechar} aria-label="Fechar">✕</button></header>
      {confirma ? <div className="contratos-confirma"><div className="contratos-fotos">{confirma.slice(0, 6).map((j) => <FotoJogador key={j.id} jogo={jogo} j={j} tamanho={76} />)}</div><div><h3>Avisar {confirma.length === 1 ? `${confirma[0].apelido} que ele não vai ficar` : `${confirma.length} jogadores que não vão ficar`}?</h3><p>Jogam até o fim do ano e saem de graça. De julho em diante, podem assinar com outro clube. A moral cai.</p><div className="linha-acoes"><button className="btn perigo" onClick={() => { for (const j of confirma) C.dispensar(j.id); depois(`${confirma.map((j) => j.apelido).join(', ')}: avisados.`); setConfirma(null); }}>Avisar que não renova</button><button className="btn" onClick={() => setConfirma(null)}>Voltar</button></div></div></div>
        : l.length === 0 ? <p className="vazio">Nenhum contrato acaba neste ano.</p> : <>
          <div className="contratos-folha"><span>Folha</span><i><b style={{ width: `${Math.min(100, (folha / limite) * 100)}%` }} /><b className={cabe ? 'aumento' : 'aumento estoura'} style={{ width: `${Math.min(100 - Math.min(100, (folha / limite) * 100), (Math.max(0, sobe) / limite) * 100)}%` }} /></i><strong className={cabe ? '' : 'neg'}>{dinheiro(folha)} → {dinheiro(folha + sobe)}</strong><small>limite {dinheiro(limite)}</small></div>
          {aviso && <p className="contratos-aviso" role="status">{aviso}</p>}
          <ul>{l.map((j) => { const o = Math.round(overall(j)), x = C.leitura(j), nota = notaMedia(j), t = termos.get(j.id)!, nao = C.naoRenova(j), pre = jogo.pre.de(j.id); return (
            <li key={j.id} className={`${marcados.has(j.id) ? 'marcado' : ''}${pend.has(j.id) ? '' : ' adiado'}`}>
              <input type="checkbox" aria-label={`Marcar ${j.apelido}`} checked={marcados.has(j.id)} disabled={!!pre || nao} onChange={() => marcar(j.id)} />
              <button className="contratos-quem" data-jogador={j.id} onClick={() => aoVer(j)}><FotoJogador jogo={jogo} j={j} tamanho={50} /><b className={`nota ${faixaNota(o)}`}>{o}</b><span><strong>{j.apelido}</strong><small>{j.posicao}, {jogo.idade(j)} anos{x.naPosicao > 0 && `, ${x.naPosicao}º de ${x.opcoes} na posição`}</small></span></button>
              <span className="contratos-dado"><b>{j.temporada.jogos} {j.temporada.jogos === 1 ? 'jogo' : 'jogos'}</b><small>{nota ? `nota ${nota.toFixed(1).replace('.', ',')}` : 'sem nota'}</small></span>
              {t.pode ? <span className="contratos-dado largo"><b>{dinheiro(j.contrato!.salario)} → {dinheiro(t.salario)}</b><small>{t.nomePapel}, {t.anos} {t.anos === 1 ? 'ano' : 'anos'}</small></span> : <span className="contratos-dado largo"><small>{pre ? `Já assinou com o ${jogo.clube(pre.paraId).nomeCurto}` : nao ? 'Avisado: não fica' : t.porque}</small></span>}
              <span className="contratos-acoes">{pre ? null : nao ? <button className="btn" onClick={() => { C.voltarAtras(j.id); depois(''); }}>Voltar atrás</button> : <button className="btn" title="Tentar pagar menos do que ele pede" onClick={() => aoRenovar(j)}>Conversar</button>}</span>
            </li>); })}</ul>
          <footer className="barra-lote"><label><input type="checkbox" checked={quem.length === l.length} onChange={() => setMarcados(quem.length === l.length ? new Set() : new Set(l.filter((j) => !jogo.pre.de(j.id) && !C.naoRenova(j)).map((j) => j.id)))} /> Todos</label><span className="espaco" />
            <button className="btn" disabled={!quem.length} onClick={() => { quem.forEach((j) => C.adiar(j.id)); depois('O aviso volta em 45 dias.'); }}>Decidir depois</button><button className="btn" disabled={!quem.length} onClick={() => setConfirma(quem)}>Não renovar</button><button className="btn primario" disabled={!renovaveis.length || !cabe} title={cabe ? 'Pelo que cada um pede. Conversar um por um pode sair mais barato' : 'Passa do limite da folha: desmarque alguém'} onClick={renovar}>{cabe ? `Renovar ${renovaveis.length} (${sobe >= 0 ? '+' : '−'}${dinheiro(Math.abs(sobe))}/mês)` : 'Não cabe na folha'}</button></footer>
        </>}
    </div></div>
  );
}
