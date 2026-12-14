/** Diretoria: confiança, objetivos da temporada com progresso, pedidos em aberto, copas e saúde financeira. */
import { dinheiro } from '../aplicacao/jogo';
import { rotuloConfianca } from '../nucleo/administracao/diretoria';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { NomeClube } from './componentes';
import type { PropsTela } from './telas';

function Meta({ titulo, estado, texto, progresso, tom }: { titulo: string; estado: string; texto: string; progresso: number; tom: 'pos' | 'neg' | 'neutro' }) {
  return (
    <div className={`meta ${tom}`}>
      <div className="meta-topo"><strong>{titulo}</strong><span className={`selo-meta ${tom}`}>{estado}</span></div>
      <p className="mudo">{texto}</p>
      <div className="barra"><span style={{ width: `${Math.max(3, Math.min(100, progresso))}%` }} /></div>
    </div>
  );
}

export function DiretoriaTela({ jogo }: PropsTela) {
  const e = jogo.estado;
  const g = e.gestor;
  const clube = jogo.clubeDoGestor()!;
  const comp = jogo.competicaoDoClube(clube.id);
  const pos = jogo.posicaoNaTabela(clube.id);
  const n = comp.clubes.length;
  const obj = g.objetivo;
  const jogos = jogo.tabela(comp.id).find((l) => l.clubeId === clube.id)?.jogos ?? 0;
  const folha = folhaSalarial(jogo.elenco(clube.id));
  const pedidos = (e.pedidos ?? []).filter((p) => p.status === 'aberto');
  const copas = Object.values(e.copas ?? {}).filter((c) => c.vivos.includes(clube.id) || c.fases.some((f) => f.partidas.some((id) => { const p = e.partidas.find((x) => x.id === id); return p && (p.mandanteId === clube.id || p.visitanteId === clube.id); })));
  const gruposCont = Object.values(e.competicoes).filter((c) => c.continental && c.clubes.includes(clube.id));
  const orc = jogo.orcamento();
  const ligaProgresso = obj ? Math.round(((n - pos + 1) / Math.max(1, n - obj.posicaoMaxima + 1)) * 100) : 0;
  const ligaOk = obj ? pos <= obj.posicaoMaxima : true;
  return (
    <>
      <div className="cabecalho"><div><h1>Diretoria</h1><p className="lead" style={{ margin: 0 }}>O que a diretoria do {clube.nomeCurto} espera nesta temporada e como você está indo.</p></div></div>
      <div className="diretoria-topo">
        <div className="confianca-grande">
          <span className="rotulo">Confiança da diretoria</span>
          <strong className={g.confianca < 30 ? 'neg' : g.confianca >= 60 ? 'pos' : ''}>{rotuloConfianca(g.confianca)}</strong>
          <div className="barra larga"><span style={{ width: `${g.confianca}%`, background: g.confianca < 30 ? 'var(--cartao)' : undefined }} /></div>
          <small className="mudo">{g.confianca < 30 ? 'Risco de demissão: resultados são urgentes.' : g.confianca < 50 ? 'A diretoria está atenta. Uma sequência ruim pesa.' : 'Ambiente tranquilo para trabalhar.'}</small>
        </div>
        <div className="diretoria-resumo">
          <div><span className="rotulo">Reputação do gestor</span><strong>{g.reputacao}</strong></div>
          <div><span className="rotulo">Verba restante</span><strong>{dinheiro(jogo.verbaRestante())}</strong><small className="mudo">de {dinheiro(orc.verba)}</small></div>
          <div><span className="rotulo">Folha</span><strong className={folha > clube.financas.limiteFolha ? 'neg' : ''}>{dinheiro(folha)}</strong><small className="mudo">limite {dinheiro(clube.financas.limiteFolha)}</small></div>
        </div>
      </div>

      <h2>Objetivos da temporada {e.temporada}</h2>
      <div className="grade-metas">
        {obj && <Meta titulo={comp.nomeCurto} estado={jogos === 0 ? 'Não começou' : ligaOk ? 'No caminho' : 'Abaixo do esperado'} tom={jogos === 0 ? 'neutro' : ligaOk ? 'pos' : 'neg'} texto={`${obj.texto}. Hoje: ${pos}º de ${n}${jogos ? ` após ${jogos} jogos` : ''}.`} progresso={jogos ? ligaProgresso : 0} />}
        <Meta titulo="Finanças" estado={folha <= clube.financas.limiteFolha && clube.financas.saldo >= 0 ? 'Em ordem' : 'Atenção'} tom={folha <= clube.financas.limiteFolha && clube.financas.saldo >= 0 ? 'pos' : 'neg'}
          texto={`Folha ${folha <= clube.financas.limiteFolha ? 'dentro' : 'acima'} do limite e caixa ${clube.financas.saldo >= 0 ? 'positivo' : 'no vermelho'} (${dinheiro(clube.financas.saldo)}).`} progresso={Math.min(100, (clube.financas.limiteFolha / Math.max(1, folha)) * 70)} />
        {copas.map((c) => {
          const viva = c.vivos.includes(clube.id) && !c.campeao;
          const fase = c.fases[c.faseAtual]?.nome ?? c.fases[c.fases.length - 1]?.nome;
          return <Meta key={c.id} titulo={c.nome} estado={c.campeao === clube.id ? 'Campeão!' : viva ? 'Na disputa' : 'Eliminado'} tom={c.campeao === clube.id || viva ? 'pos' : 'neg'} texto={c.campeao === clube.id ? 'Título conquistado.' : viva ? `Próxima etapa: ${fase}.` : 'Fora da competição nesta temporada.'} progresso={((c.faseAtual + (viva ? 0 : 0)) / Math.max(1, c.fases.length)) * 100} />;
        })}
        {gruposCont.map((gr) => {
          const tab = jogo.tabela(gr.id);
          const p = tab.findIndex((l) => l.clubeId === clube.id) + 1;
          const comecou = (tab.find((l) => l.clubeId === clube.id)?.jogos ?? 0) > 0;
          return <Meta key={gr.id} titulo={`${gr.nomeCurto} · ${gr.continental!.rotulo}`} estado={!comecou ? 'Não começou' : p <= 2 ? 'Classificando' : 'Fora da zona'} tom={!comecou ? 'neutro' : p <= 2 ? 'pos' : 'neg'} texto={comecou ? `${p}º no grupo. Os dois primeiros vão às oitavas.` : `Grupo com ${gr.clubes.filter((x) => x !== clube.id).map((x) => jogo.clube(x).nomeCurto).join(', ')}. Os dois primeiros vão às oitavas.`} progresso={comecou ? ((5 - p) / 4) * 100 : 0} />;
        })}
      </div>

      <h2>Pedidos da diretoria</h2>
      {pedidos.length === 0 ? <p className="vazio">Nenhum pedido em aberto. A diretoria costuma cobrar algo nas janelas e em momentos de crise.</p> : (
        <div className="grade-metas">
          {pedidos.map((p) => {
            const pr = jogo.diretoria.progresso(p);
            return <Meta key={p.id} titulo={p.titulo} estado={pr.cumprido ? 'Cumprido' : `Prazo ${formatarDataCurta(p.prazo)}`} tom={pr.cumprido ? 'pos' : p.obrigatorio ? 'neg' : 'neutro'} texto={`${p.texto} ${pr.texto}${p.recompensa ? ` Recompensa: +${p.recompensa} de confiança.` : ''}`} progresso={pr.cumprido ? 100 : 40} />;
          })}
        </div>
      )}

      {g.historico.length > 0 && <>
        <h2>Temporadas anteriores</h2>
        <table>
          <thead><tr><th>Temporada</th><th>Clube</th><th className="n">Posição</th><th className="n">Meta</th><th className="n">V-E-D</th></tr></thead>
          <tbody>{[...g.historico].reverse().map((h) => (
            <tr key={h.temporada + h.clubeId}><td>{h.temporada}</td><td><NomeClube clube={jogo.clube(h.clubeId)} tamanho={16} curto /></td>
              <td className={`n ${h.posicao <= h.objetivo ? 'pos' : 'neg'}`}>{h.posicao}º</td><td className="n mudo">até {h.objetivo}º</td><td className="n">{h.vitorias}-{h.empates}-{h.derrotas}</td></tr>
          ))}</tbody>
        </table>
      </>}
    </>
  );
}
