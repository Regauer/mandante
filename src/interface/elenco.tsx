/**
 * Central do elenco: gestão do grupo (salários, contratos, situação), com seleção múltipla,
 * ações em lote, menu do botão direito e cartão rápido ao passar o mouse. O campo com as peças fica na tela Elenco.
 */
import { useEffect, useState, type MouseEvent } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota, notasCategorias } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type AtributoJogo, type Jogador } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { colunasJogador, Segmentado, TabelaOrdenavel } from './componentes';
import { FotoJogador } from './foto';
import { notaMedia } from './cartao-jogador';
import { ConversaNegociacao } from './negociacao';
import type { PropsTela } from './telas';

export function CentralElenco({ jogo, abrirJogador, atualizar }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const elenco = jogo.elenco(clube.id);
  const m = jogo.mercado;
  const [aba, setAba] = useState<'geral' | 'temporada' | 'contratos'>('contratos');
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<{ x: number; y: number; j: Jogador } | null>(null);
  const [renovar, setRenovar] = useState<Jogador | null>(null);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    const fechar = () => setMenu(null);
    window.addEventListener('click', fechar);
    window.addEventListener('scroll', fechar, true);
    return () => { window.removeEventListener('click', fechar); window.removeEventListener('scroll', fechar, true); };
  }, []);

  const alternarMarcado = (id: string) => setMarcados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const todosMarcados = marcados.size === elenco.length && elenco.length > 0;
  const emLote = (acao: 'vender' | 'tirar') => {
    let n = 0;
    for (const id of marcados) { const aVenda = m.aVenda(id); if ((acao === 'vender' && !aVenda) || (acao === 'tirar' && aVenda)) { m.alternarAVenda(id); n++; } }
    setAviso(acao === 'vender' ? `${n} jogador(es) colocados à venda. Clubes interessados vão mandar propostas nas janelas.` : `${n} jogador(es) retirados da venda.`);
    setMarcados(new Set());
    atualizar();
  };
  const abrirMenu = (e: MouseEvent, j: Jogador) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX, y: e.clientY, j }); };
  const acabando = elenco.filter((j) => j.contrato && j.contrato.fim <= jogo.estado.temporada).length;
  const aVenda = elenco.filter((j) => m.aVenda(j.id)).length;

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Central do elenco</h1>
          <p className="lead" style={{ margin: 0 }}>Salários, contratos e situação de cada jogador. Clique para abrir a ficha; botão direito para mais opções.</p>
        </div>
        <Segmentado opcoes={[{ v: 'contratos', rotulo: 'Contratos' }, { v: 'geral', rotulo: 'Visão geral' }, { v: 'temporada', rotulo: 'Temporada' }]} valor={aba} aoMudar={setAba} />
      </div>
      <div className="central-resumo">
        <div><span className="rotulo">Jogadores</span><strong>{elenco.length}</strong></div>
        <div><span className="rotulo">Folha mensal</span><strong>{dinheiro(folhaSalarial(elenco))}</strong><small className="mudo">limite {dinheiro(clube.financas.limiteFolha)}</small></div>
        <div><span className="rotulo">Contratos acabando</span><strong className={acabando ? 'neg' : ''}>{acabando}</strong></div>
        <div><span className="rotulo">À venda</span><strong>{aVenda}</strong></div>
        <div><span className="rotulo">Lesionados</span><strong>{elenco.filter((j) => j.lesaoDias > 0).length}</strong></div>
      </div>

      <div className="linha-resultado">
        <label className="marcar"><input type="checkbox" checked={todosMarcados} onChange={() => setMarcados(todosMarcados ? new Set() : new Set(elenco.map((j) => j.id)))} /> Selecionar todos</label>
        {marcados.size > 0 ? (
          <div className="acoes-lote">
            <strong>{marcados.size} selecionado(s)</strong>
            <button className="btn" onClick={() => emLote('vender')}>Colocar à venda</button>
            <button className="btn" onClick={() => emLote('tirar')}>Tirar da venda</button>
            <button className="btn" onClick={() => setMarcados(new Set())}>Limpar seleção</button>
          </div>
        ) : <span className="mudo">Marque as caixas para agir em vários jogadores de uma vez.</span>}
      </div>
      {aviso && <p className="retorno pos">{aviso}</p>}
      <div onContextMenu={(e) => {
        const linha = (e.target as HTMLElement).closest('tr[data-id]');
        const j = linha ? elenco.find((x) => x.id === linha.getAttribute('data-id')) : null;
        if (j) abrirMenu(e, j);
      }}>
        <TabelaOrdenavel linhas={elenco} chave={(j) => j.id} aoClicar={abrirJogador} ordemInicial="pos" classeLinha={(j) => (marcados.has(j.id) ? 'marcada' : '')}
          colunas={[
            { id: 'sel', rotulo: '', valor: (j: Jogador) => (marcados.has(j.id) ? 1 : 0), render: (j: Jogador) => <input type="checkbox" aria-label={`Selecionar ${j.apelido}`} checked={marcados.has(j.id)} onClick={(e) => e.stopPropagation()} onChange={() => alternarMarcado(j.id)} /> },
            { id: 'foto', rotulo: '', valor: () => 0, render: (j: Jogador) => <FotoJogador jogo={jogo} j={j} tamanho={36} /> },
            ...colunasJogador(jogo, aba === 'temporada' ? [
              { id: 'j', rotulo: 'J', valor: (j: Jogador) => j.temporada.jogos, num: true },
              { id: 'g', rotulo: 'Gols', valor: (j: Jogador) => j.temporada.gols, num: true },
              { id: 'a', rotulo: 'Assist.', valor: (j: Jogador) => j.temporada.assistencias, num: true },
              { id: 'nota', rotulo: 'Média', valor: (j: Jogador) => notaMedia(j) ?? 0, render: (j: Jogador) => notaMedia(j)?.toFixed(2) ?? '—', num: true },
            ] : aba === 'contratos' ? [
              { id: 'sal', rotulo: 'Salário', valor: (j: Jogador) => j.contrato?.salario ?? 0, render: (j: Jogador) => dinheiro(j.contrato?.salario ?? 0), num: true },
              { id: 'fim', rotulo: 'Contrato até', valor: (j: Jogador) => j.contrato?.fim ?? 0, render: (j: Jogador) => <span className={j.contrato && j.contrato.fim <= jogo.estado.temporada ? 'neg' : ''}>{j.contrato?.fim}</span>, num: true },
              { id: 'valor', rotulo: 'Valor', valor: (j: Jogador) => m.valor(j), render: (j: Jogador) => dinheiro(m.valor(j)), num: true },
              { id: 'venda', rotulo: 'Situação', valor: (j: Jogador) => (m.aVenda(j.id) ? 1 : 0), render: (j: Jogador) => (m.aVenda(j.id) ? <span className="etiqueta lesao">À venda</span> : '') },
            ] : [{ id: 'valor', rotulo: 'Valor', valor: (j: Jogador) => m.valor(j), render: (j: Jogador) => dinheiro(m.valor(j)), num: true }]),
          ]} />
      </div>

      {menu && (
        <div className="menu-contexto" style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.min(menu.y, window.innerHeight - 220) }} role="menu" onClick={(e) => e.stopPropagation()}>
          <strong>{menu.j.apelido}</strong>
          <button role="menuitem" onClick={() => { abrirJogador(menu.j); setMenu(null); }}>Ver ficha</button>
          <button role="menuitem" onClick={() => { setRenovar(menu.j); setMenu(null); }}>Conversar sobre renovação</button>
          <button role="menuitem" onClick={() => { m.alternarAVenda(menu.j.id); setAviso(m.aVenda(menu.j.id) ? `${menu.j.apelido} colocado à venda.` : `${menu.j.apelido} retirado da venda.`); setMenu(null); atualizar(); }}>{m.aVenda(menu.j.id) ? 'Tirar da venda' : 'Colocar à venda'}</button>
          <button role="menuitem" onClick={() => { alternarMarcado(menu.j.id); setMenu(null); }}>{marcados.has(menu.j.id) ? 'Desmarcar' : 'Selecionar para ações em lote'}</button>
        </div>
      )}
      {renovar && <ConversaNegociacao jogo={jogo} j={renovar} tipo="renovacao" aoFechar={() => { setRenovar(null); atualizar(); }} aoMudar={atualizar} />}
    </>
  );
}

/** Cartão que aparece ao passar o mouse numa peça: o essencial sem abrir a ficha. */
export function CartaoRapido({ jogo, j, x, y }: { jogo: Jogo; j: Jogador; x: number; y: number }) {
  const o = Math.round(overall(j));
  const cats = notasCategorias(j.posicao, (a: AtributoJogo) => j.atr[a]);
  const esquerda = x + 320 > window.innerWidth ? x - 340 : x;
  return (
    <div className="cartao-rapido" style={{ left: Math.max(8, esquerda), top: Math.max(8, Math.min(y, window.innerHeight - 280)) }} role="tooltip">
      <div className="cr-topo">
        <FotoJogador jogo={jogo} j={j} tamanho={72} />
        <div><strong>{j.nome}</strong><span className="mudo">{NOME_POSICAO[j.posicao]} · {jogo.idade(j)} anos</span><span className="mudo">{j.nacionalidade} · {j.altura} cm</span></div>
        <span className={`nota ${faixaNota(o)}`}>{o}</span>
      </div>
      <div className="cr-cats">{cats.map(({ categoria, nota }) => <span key={categoria.id}><small>{categoria.sigla}</small><b className={`nota ${faixaNota(nota)}`}>{nota}</b></span>)}</div>
      <div className="cr-linha"><span>Condição {Math.round(j.condicao)}%</span><span>Moral {Math.round(j.moral)}</span><span>Potencial {j.potEstimado[0]}–{j.potEstimado[1]}</span></div>
      <div className="cr-linha"><span>{j.temporada.jogos} jogos · {j.temporada.gols} gols · {j.temporada.assistencias} assist.</span><span>Média {notaMedia(j)?.toFixed(2) ?? '—'}</span></div>
      <div className="cr-linha mudo"><span>{j.contrato ? `${dinheiro(j.contrato.salario)}/mês até ${j.contrato.fim}` : 'Sem contrato'}</span>{j.lesaoDias > 0 && <span className="neg">✚ {j.lesaoNome} ({j.lesaoDias}d)</span>}</div>
    </div>
  );
}
