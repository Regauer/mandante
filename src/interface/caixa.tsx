import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Mensagem, TipoMensagem } from '../nucleo/entidades/tipos';
import { formatarData, formatarDataCurta } from '../nucleo/tempo/datas';
import { Segmentado } from './componentes';
import { FotoJogador } from './foto';
import { Rosto } from './rosto';
import type { PropsTela } from './telas';

const NOME_TIPO: Record<TipoMensagem, string> = { diretoria: 'Diretoria', comissao: 'Comissão técnica', jogador: 'Jogadores', imprensa: 'Imprensa', sistema: 'Clube' };

export function RostoRemetente({ jogo, m, tamanho = 40 }: { jogo: Jogo; m: Mensagem; tamanho?: number }) {
  const r = m.remetente;
  if (r?.jogadorId && jogo.estado.jogadores[r.jogadorId]) return <FotoJogador jogo={jogo} j={jogo.estado.jogadores[r.jogadorId]} tamanho={tamanho} />;
  const clube = r?.clubeId ? jogo.estado.clubes[r.clubeId] : null;
  return <Rosto semente={r?.semente ?? m.tipo} idade={r?.idade ?? 45} feminino={r?.feminino} roupa={clube?.cores[0] ?? '#3a4a6b'} formal={m.tipo === 'diretoria'} tamanho={tamanho} />;
}

export function CaixaTela({ jogo, atualizar, abrirJogador }: PropsTela) {
  const [filtro, setFiltro] = useState<'todas' | TipoMensagem>('todas');
  const msgs = [...jogo.estado.caixa].reverse().filter((m) => filtro === 'todas' || m.tipo === filtro);
  const [abertaId, setAberta] = useState<string | null>(msgs[0]?.id ?? null);
  const aberta = jogo.estado.caixa.find((m) => m.id === abertaId) ?? null;
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);
  const [contra, setContra] = useState(0);
  if (aberta && !aberta.lida) { aberta.lida = true; queueMicrotask(atualizar); }
  const pedidos = jogo.diretoria.abertos();
  const agir = (r: { ok: boolean; motivo: string }) => { setRetorno(r); atualizar(); };

  const proposta = aberta?.acao?.tipo === 'propostaRecebida' && !aberta.resolvida ? jogo.mercado.propostaPorId(aberta.acao.propostaId) : null;
  const jogadorProposta = proposta ? jogo.estado.jogadores[proposta.jogadorId] : null;

  return (
    <>
      <div className="cabecalho">
        <div><h1>Caixa de entrada</h1><p className="lead" style={{ margin: 0 }}>Diretoria, comissão, jogadores e imprensa falam com você por aqui.</p></div>
        <Segmentado opcoes={[{ v: 'todas', rotulo: 'Todas' }, { v: 'diretoria', rotulo: 'Diretoria' }, { v: 'comissao', rotulo: 'Comissão' }, { v: 'jogador', rotulo: 'Jogadores' }, { v: 'imprensa', rotulo: 'Imprensa' }, { v: 'sistema', rotulo: 'Clube' }]}
          valor={filtro} aoMudar={(v) => { setFiltro(v); setRetorno(null); }} />
      </div>
      {pedidos.length > 0 && (
        <div className="pedidos">
          {pedidos.map((p) => {
            const pr = jogo.diretoria.progresso(p);
            return (
              <div key={p.id} className={`pedido ${p.obrigatorio ? 'exige' : ''}`}>
                <span className="pedido-tag">{p.obrigatorio ? 'Exigência' : 'Pedido'}</span>
                <strong>{p.titulo}</strong>
                <span className="mudo">{pr.texto} · até {formatarDataCurta(p.prazo)}</span>
              </div>
            );
          })}
        </div>
      )}
      <div className="caixa">
        <div className="caixa-lista" role="list">
          {msgs.length === 0 && <p className="mudo" style={{ padding: 14 }}>Nenhuma mensagem aqui.</p>}
          {msgs.map((m) => (
            <button key={m.id} role="listitem" className={`caixa-item ${m.id === abertaId ? 'ativa' : ''} ${m.lida ? '' : 'nova'}`} onClick={() => { setAberta(m.id); setRetorno(null); }}>
              <RostoRemetente jogo={jogo} m={m} tamanho={36} />
              <span className="caixa-texto">
                <span className="caixa-titulo">{m.titulo}</span>
                <span className="mudo">{m.remetente?.nome ?? NOME_TIPO[m.tipo]} · {formatarDataCurta(m.dia)}{m.acao && !m.resolvida ? ' · aguarda resposta' : ''}</span>
              </span>
            </button>
          ))}
        </div>
        {aberta ? (
          <article className="bloco caixa-aberta" key={aberta.id}>
            <header className="carta-cab">
              <RostoRemetente jogo={jogo} m={aberta} tamanho={64} />
              <div>
                <div className="carta-de">{aberta.remetente?.nome ?? NOME_TIPO[aberta.tipo]}</div>
                <div className="mudo">{aberta.remetente?.cargo ?? NOME_TIPO[aberta.tipo]}</div>
                <div className="mudo" style={{ fontSize: 12 }}>{formatarData(aberta.dia)}</div>
              </div>
            </header>
            <h2>{aberta.titulo}</h2>
            <p className="texto-msg">{aberta.texto}</p>
            {aberta.remetente?.jogadorId && jogo.estado.jogadores[aberta.remetente.jogadorId] && (
              <button className="btn" onClick={() => abrirJogador(jogo.estado.jogadores[aberta.remetente!.jogadorId!])}>Ver ficha do jogador</button>
            )}
            {proposta && jogadorProposta && (
              <div className="acoes-carta">
                <button className="btn primario" onClick={() => agir(jogo.mercado.aceitarProposta(proposta.id))}>Aceitar {dinheiro(proposta.valor)}</button>
                <button className="btn" onClick={() => agir(jogo.mercado.recusarProposta(proposta.id))}>Recusar</button>
                <span className="contra">
                  <input type="number" step={100000} value={contra || Math.round(proposta.valor * 1.25 / 100000) * 100000} onChange={(e) => setContra(Number(e.target.value))} aria-label="Valor a pedir" />
                  <button className="btn" onClick={() => agir(jogo.mercado.contrapropor(proposta.id, contra || proposta.valor * 1.25))}>Pedir mais</button>
                </span>
                <button className="btn" onClick={() => abrirJogador(jogadorProposta)}>Ver {jogadorProposta.apelido}</button>
              </div>
            )}
            {aberta.resolvida && <p className="selo-resolvida">{aberta.resolvida}</p>}
            {retorno && <p className={retorno.ok ? 'pos' : 'neg'}>{retorno.motivo}</p>}
          </article>
        ) : <p className="vazio">Escolha uma mensagem.</p>}
      </div>
    </>
  );
}
