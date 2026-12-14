import { useMemo, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import { POSICOES, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { colunasJogador, Escudo, NomeClube, Segmentado, TabelaOrdenavel } from './componentes';
import { FotoJogador } from './foto';
import { ConversaNegociacao, type TipoConversa } from './negociacao';
import type { PropsTela } from './telas';

type Aba = 'procurar' | 'observados' | 'negociacoes' | 'noticias';
type Situacao = 'todos' | 'livres' | 'comClube' | 'acabando';

interface Filtros {
  nome: string; pos: Posicao | 'todas'; situacao: Situacao; idadeMin: number; idadeMax: number; geralMin: number; geralMax: number; potMin: number; clube: string;
  valorMin: number; valorMax: number; salarioMax: number; estilo: Caracteristica | 'todos'; pe: 'todos' | 'D' | 'E'; alturaMin: number; divisao: string; soInteressados: boolean;
}

const FILTROS_PADRAO: Filtros = {
  nome: '', pos: 'todas', situacao: 'todos', idadeMin: 15, idadeMax: 40, geralMin: 0, geralMax: 0, potMin: 0, clube: '', valorMin: 0, valorMax: 0, salarioMax: 0,
  estilo: 'todos', pe: 'todos', alturaMin: 0, divisao: 'todas', soInteressados: false,
};

type Ordem = 'geral' | 'potencial' | 'media' | 'valor' | 'salario' | 'idade' | 'nome';
const ORDENS: [Ordem, string][] = [['geral', 'Geral'], ['potencial', 'Potencial'], ['media', 'Nota média'], ['valor', 'Valor'], ['salario', 'Salário'], ['idade', 'Idade'], ['nome', 'Nome']];
/** Nota média na temporada (só quem jogou). */
export const notaMedia = (j: Jogador): number | null => (j.temporada.jogos > 0 ? j.temporada.notaSoma / j.temporada.jogos : null);
const SALARIOS = [0, 20e3, 50e3, 100e3, 200e3, 400e3, 800e3];

export function MercadoTela({ jogo, abrirJogador, atualizar }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const m = jogo.mercado;
  const [aba, setAba] = useState<Aba>('procurar');
  const [f, setF] = useState<Filtros>(FILTROS_PADRAO);
  const [maisFiltros, setMaisFiltros] = useState(false);
  const [vista, setVista] = useState<'cartoes' | 'lista'>('cartoes');
  const [limite, setLimite] = useState(48);
  const [ordem, setOrdem] = useState<Ordem>('geral');
  const [desc, setDesc] = useState(true);
  const muda = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setF((x) => ({ ...x, [k]: v }));
  const janela = m.janelaAtual();
  const proxima = m.proximaJanela();
  const folga = clube.financas.limiteFolha - folhaSalarial(jogo.elenco(clube.id));
  const observados = (jogo.estado.observados ?? []).map((id) => jogo.estado.jogadores[id]).filter(Boolean);
  const acordos = (jogo.estado.acordos ?? []).filter((a) => a.expira >= jogo.estado.dia);
  const propostas = jogo.estado.propostas ?? [];

  // time digitado → id (nome curto ou completo, sem diferença de maiúsculas)
  const nomesClubes = useMemo(() => Object.values(jogo.estado.clubes).map((c) => c.nomeCurto).sort((a, b) => a.localeCompare(b, 'pt-BR')), [jogo]);
  const clubeFiltro = useMemo(() => { const t = f.clube.trim().toLowerCase(); if (!t) return null; const c = Object.values(jogo.estado.clubes).find((x) => x.nomeCurto.toLowerCase() === t || x.nome.toLowerCase() === t); return c?.id ?? null; }, [jogo, f.clube]);
  const resultado = useMemo(() => {
    if (aba !== 'procurar') return [];
    const busca = f.nome.trim().toLowerCase();
    return Object.values(jogo.estado.jogadores).filter((j) => {
      if (j.clubeId === clube.id) return false;
      if (busca && !j.nome.toLowerCase().includes(busca) && !j.apelido.toLowerCase().includes(busca)) return false;
      if (f.pos !== 'todas' && j.posicao !== f.pos && !(j.secundarias[f.pos] && j.secundarias[f.pos]! >= 70)) return false;
      if (f.situacao === 'livres' && j.clubeId) return false;
      if (f.situacao === 'comClube' && !j.clubeId) return false;
      if (f.situacao === 'acabando' && (!j.contrato || j.contrato.fim > jogo.estado.temporada)) return false;
      const idade = jogo.idade(j);
      if (idade < f.idadeMin || idade > f.idadeMax) return false;
      if (f.geralMin && jogo.overallVisto(j) < f.geralMin) return false;
      if (f.geralMax && jogo.overallVisto(j) > f.geralMax) return false;
      if (clubeFiltro && j.clubeId !== clubeFiltro) return false;
      if (f.potMin && j.potEstimado[1] < f.potMin) return false;
      if (f.estilo !== 'todos' && !j.caracteristicas.includes(f.estilo)) return false;
      if (f.pe !== 'todos' && j.pe !== f.pe && j.pe !== 'A') return false;
      if (f.alturaMin && j.altura < f.alturaMin) return false;
      if (f.divisao !== 'todas') {
        if (f.divisao === 'livre' ? j.clubeId !== null : !j.clubeId || (f.divisao === 'serie-d' ? !jogo.estado.competicoes[jogo.clube(j.clubeId).divisaoId]?.grupo : jogo.clube(j.clubeId).divisaoId !== f.divisao)) return false;
      }
      if (f.valorMax && j.clubeId && m.valorVisto(j) > f.valorMax) return false;
      if (f.valorMin && (!j.clubeId || m.valorVisto(j) < f.valorMin)) return false;
      if (f.salarioMax && m.salarioPedido(j) > f.salarioMax) return false;
      if (f.soInteressados && !m.jogadorTopa(j)) return false;
      return true;
    }).map((j) => ({ j, k: chaveOrdem(j) })).sort((a, b) => {
      const x = a.k, y = b.k;
      const c = typeof x === 'string' ? (x as string).localeCompare(y as string, 'pt-BR') : (x as number) - (y as number);
      return desc ? -c : c;
    }).map((x) => x.j).slice(0, 150);
    function chaveOrdem(j: Jogador): number | string {
      switch (ordem) {
        case 'potencial': return j.potEstimado[1];
        case 'media': return notaMedia(j) ?? (desc ? -1 : 99);
        case 'valor': return j.clubeId ? m.valorVisto(j) : 0;
        case 'salario': return m.salarioPedido(j);
        case 'idade': return jogo.idade(j);
        case 'nome': return j.apelido;
        default: return jogo.overallVisto(j);
      }
    }
  }, [jogo, f, aba, clube.id, m, ordem, desc, clubeFiltro]);

  const colunasMercado = (linhas: 'busca' | 'obs') => colunasJogador(jogo, [
    { id: 'clube', rotulo: 'Clube', valor: (j: Jogador) => (j.clubeId ? jogo.clube(j.clubeId).nomeCurto : 'Livre'), render: (j: Jogador) => (j.clubeId ? <NomeClube clube={jogo.clube(j.clubeId)} tamanho={24} curto /> : <span className="pos">Livre</span>) },
    { id: 'valor', rotulo: 'Valor', valor: (j: Jogador) => (j.clubeId ? m.valorVisto(j) : 0), render: (j: Jogador) => (j.clubeId ? dinheiro(m.valorVisto(j)) : '—'), num: true, titulo: 'Valor de mercado estimado pelo seu olheiro' },
    { id: 'media', rotulo: 'Média', valor: (j: Jogador) => notaMedia(j) ?? 0, render: (j: Jogador) => { const n = notaMedia(j); return n === null ? '—' : n.toFixed(2); }, num: true, titulo: 'Nota média nas partidas da temporada' },
    { id: 'pede', rotulo: 'Salário', valor: (j: Jogador) => m.salarioPedido(j), render: (j: Jogador) => dinheiro(m.salarioPedido(j)), num: true, titulo: 'Salário que ele pediria para vir' },
    { id: 'topa', rotulo: 'Interesse', valor: (j: Jogador) => (m.jogadorTopa(j) ? 1 : 0), render: (j: Jogador) => (m.jogadorTopa(j) ? <span className="pos">Aberto</span> : <span className="neg">Não quer</span>) },
    { id: 'obs', rotulo: '', valor: (j: Jogador) => (m.observado(j.id) ? 1 : 0), render: (j: Jogador) => (
      <button className={`estrela ${m.observado(j.id) ? 'ativa' : ''}`} aria-label={m.observado(j.id) ? 'Deixar de observar' : 'Observar'} title={m.observado(j.id) ? 'Deixar de observar' : 'Observar'}
        onClick={(e) => { e.stopPropagation(); m.alternarObservado(j.id); atualizar(); }}>{m.observado(j.id) ? '★' : '☆'}</button>
    ) },
  ]).filter((c) => linhas === 'obs' || c.id !== 'cond');

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Mercado</h1>
          <p className="lead" style={{ margin: 0 }}>
            <span className={`selo ${janela ? 'aberta' : ''}`}>{janela ? `Janela aberta até ${formatarDataCurta(janela.fim)}` : `Janela fechada · abre em ${formatarDataCurta(proxima.inicio)}`}</span>
            {' '}Verba para contratar <strong className={jogo.verbaRestante() < 0 ? 'neg' : 'pos'}>{dinheiro(jogo.verbaRestante())}</strong> · espaço na folha <strong className={folga < 0 ? 'neg' : 'pos'}>{dinheiro(folga)}</strong>/mês · caixa {dinheiro(clube.financas.saldo)}
          </p>
        </div>
        <Segmentado opcoes={[
          { v: 'procurar', rotulo: 'Procurar' },
          { v: 'observados', rotulo: `Observação (${observados.length})` },
          { v: 'negociacoes', rotulo: `Negociações (${acordos.length + propostas.length})` },
          { v: 'noticias', rotulo: 'Transferências' },
        ]} valor={aba} aoMudar={setAba} />
      </div>

      {aba === 'procurar' && (
        <>
          <div className="filtros">
            <input type="text" placeholder="Nome do jogador" value={f.nome} onChange={(e) => muda('nome', e.target.value)} aria-label="Nome do jogador" />
            <select value={f.pos} onChange={(e) => muda('pos', e.target.value as Posicao | 'todas')} aria-label="Posição">
              <option value="todas">Todas as posições</option>{POSICOES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={f.situacao} onChange={(e) => muda('situacao', e.target.value as Situacao)} aria-label="Situação">
              <option value="todos">Todos</option><option value="livres">Sem contrato</option><option value="comClube">Com clube</option><option value="acabando">Contrato terminando</option>
            </select>
            <label className="campo-valor" title="Digite em reais. Deixe vazio para não filtrar.">Valor de
              <input type="number" min={0} step={100000} placeholder="mín." value={f.valorMin || ''} onChange={(e) => muda('valorMin', Number(e.target.value) || 0)} aria-label="Valor mínimo em reais" />
              até <input type="number" min={0} step={100000} placeholder="máx." value={f.valorMax || ''} onChange={(e) => muda('valorMax', Number(e.target.value) || 0)} aria-label="Valor máximo em reais" />
              {(f.valorMin || f.valorMax) ? <span className="mudo">{f.valorMin ? dinheiro(f.valorMin) : 'R$ 0'} – {f.valorMax ? dinheiro(f.valorMax) : 'sem limite'}</span> : null}
            </label>
            <label className="campo-valor">GER de <input type="number" min={0} max={99} placeholder="mín." value={f.geralMin || ''} onChange={(e) => muda('geralMin', Number(e.target.value) || 0)} aria-label="GER mínimo" style={{ width: 64 }} /> a <input type="number" min={0} max={99} placeholder="máx." value={f.geralMax || ''} onChange={(e) => muda('geralMax', Number(e.target.value) || 0)} aria-label="GER máximo" style={{ width: 64 }} /></label>
            <label className="campo-valor">Time <input list="lista-clubes" placeholder="qualquer time" value={f.clube} onChange={(e) => muda('clube', e.target.value)} aria-label="Time" style={{ width: 180 }} />
              <datalist id="lista-clubes">{nomesClubes.map((n) => <option key={n} value={n} />)}</datalist>
              {clubeFiltro && <Escudo clube={jogo.clube(clubeFiltro)} tamanho={26} />}</label>
            <label className="marcar"><input type="checkbox" checked={f.soInteressados} onChange={(e) => muda('soInteressados', e.target.checked)} /> Só quem toparia vir</label>
            <button className="btn" onClick={() => setMaisFiltros((v) => !v)} aria-expanded={maisFiltros}>{maisFiltros ? 'Menos filtros' : 'Mais filtros'}</button>
            <button className="btn" onClick={() => setF(FILTROS_PADRAO)}>Limpar</button>
          </div>
          {maisFiltros && (
            <div className="filtros extra">
              <label>Idade <input type="number" min={15} max={45} value={f.idadeMin} onChange={(e) => muda('idadeMin', Number(e.target.value))} /> a <input type="number" min={15} max={45} value={f.idadeMax} onChange={(e) => muda('idadeMax', Number(e.target.value))} /></label>
              <label>Potencial mín. <input type="number" min={0} max={99} value={f.potMin} onChange={(e) => muda('potMin', Number(e.target.value))} /></label>
              <label>Altura mín. (cm) <input type="number" min={0} max={210} value={f.alturaMin} onChange={(e) => muda('alturaMin', Number(e.target.value))} /></label>
              <select value={f.salarioMax} onChange={(e) => muda('salarioMax', Number(e.target.value))} aria-label="Salário máximo">
                {SALARIOS.map((v) => <option key={v} value={v}>{v ? `Salário até ${dinheiro(v)}` : 'Qualquer salário'}</option>)}
              </select>
              <select value={f.estilo} onChange={(e) => muda('estilo', e.target.value as Caracteristica | 'todos')} aria-label="Estilo de jogo">
                <option value="todos">Qualquer estilo</option>
                {(Object.keys(CARACTERISTICAS) as Caracteristica[]).map((c) => <option key={c} value={c}>{CARACTERISTICAS[c].nome}</option>)}
              </select>
              <select value={f.pe} onChange={(e) => muda('pe', e.target.value as Filtros['pe'])} aria-label="Pé">
                <option value="todos">Qualquer pé</option><option value="D">Destro</option><option value="E">Canhoto</option>
              </select>
              <select value={f.divisao} onChange={(e) => muda('divisao', e.target.value)} aria-label="Divisão">
                <option value="todas">Todas as divisões</option>
                {jogo.ligas().filter((c) => !c.grupo && (c.pais ?? 'BRA') === 'BRA').sort((a, b) => a.nivel - b.nivel).map((c) => <option key={c.id} value={c.id}>{c.nomeCurto}</option>)}
                {[...new Set(jogo.ligas().filter((c) => (c.pais ?? 'BRA') !== 'BRA').map((c) => c.nomePais ?? c.pais ?? ''))].sort().map((pais) => (
                  <optgroup key={pais} label={pais}>{jogo.ligas().filter((c) => (c.nomePais ?? c.pais) === pais).sort((a, b) => a.nivel - b.nivel).map((c) => <option key={c.id} value={c.id}>{c.nomeCurto}</option>)}</optgroup>
                ))}
                {Object.values(jogo.estado.competicoes).some((c) => c.grupo) && <option value="serie-d">Série D</option>}
                <option value="livre">Sem clube</option>
              </select>
            </div>
          )}
          <div className="linha-resultado"><Segmentado opcoes={[{ v: 'cartoes', rotulo: 'Cartões' }, { v: 'lista', rotulo: 'Lista' }]} valor={vista} aoMudar={setVista} />
          <label className="ordenar">Ordenar por <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>{ORDENS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <button className="btn" onClick={() => setDesc((d) => !d)} title="Inverter a ordem">{desc ? '↓ Maior primeiro' : '↑ Menor primeiro'}</button></label>
          <p className="mudo" style={{ margin: 0 }}>{resultado.length === 150 ? 'Mostrando os 150 melhores. Refine os filtros para achar mais.' : `${resultado.length} jogador(es) encontrado(s).`} Clique para ver a ficha e negociar.</p></div>
          {resultado.length === 0
            ? <p className="vazio">Ninguém com esse perfil. Afrouxe um filtro, como idade ou valor.</p>
            : vista === 'lista'
              ? <TabelaOrdenavel key={ordem + desc} linhas={resultado} chave={(j) => j.id} aoClicar={abrirJogador} colunas={colunasMercado('busca')} />
              : (
                <>
                  <div className="cartoes">{resultado.slice(0, limite).map((j) => <CartaoJogador key={j.id} jogo={jogo} j={j} aoAbrir={() => abrirJogador(j)} aoObservar={() => { m.alternarObservado(j.id); atualizar(); }} />)}</div>
                  {resultado.length > limite && <button className="btn mais" onClick={() => setLimite((l) => l + 48)}>Mostrar mais</button>}
                </>
              )}
        </>
      )}

      {aba === 'observados' && (observados.length === 0
        ? <p className="vazio">Sua lista está vazia. Marque a estrela (☆) de um jogador na busca para acompanhar o valor e a fase dele.</p>
        : <div className="cartoes">{observados.map((j) => <CartaoJogador key={j.id} jogo={jogo} j={j} aoAbrir={() => abrirJogador(j)} aoObservar={() => { m.alternarObservado(j.id); atualizar(); }} />)}</div>)}

      {aba === 'negociacoes' && (
        <div className="grade grade-2">
          <div className="bloco">
            <h2>Valores acertados</h2>
            <p className="mudo" style={{ marginTop: 0 }}>O clube vendedor já aceitou. Abra a ficha e acerte o contrato com o jogador antes do prazo.</p>
            {acordos.length === 0 ? <p className="mudo">Nenhum acordo em andamento.</p> : (
              <table><tbody>{acordos.map((a) => {
                const j = jogo.estado.jogadores[a.jogadorId];
                return j ? (
                  <tr key={a.jogadorId} className="clicavel" onClick={() => abrirJogador(j)}>
                    <td><span className="pos-tag">{j.posicao}</span> {j.nome}</td><td><NomeClube clube={jogo.clube(a.clubeId)} tamanho={16} curto /></td>
                    <td className="n">{dinheiro(a.valor)}</td><td className="n mudo">até {formatarDataCurta(a.expira)}</td>
                  </tr>
                ) : null;
              })}</tbody></table>
            )}
          </div>
          <div className="bloco">
            <h2>Propostas pelos seus jogadores</h2>
            <p className="mudo" style={{ marginTop: 0 }}>Responda pela caixa de entrada ou na ficha do jogador.</p>
            {propostas.length === 0 ? <p className="mudo">Nenhuma proposta aberta. Marque jogadores como "à venda" na ficha para atrair compradores.</p> : (
              <table><tbody>{propostas.map((p) => {
                const j = jogo.estado.jogadores[p.jogadorId];
                return j ? (
                  <tr key={p.id} className="clicavel" onClick={() => abrirJogador(j)}>
                    <td><span className="pos-tag">{j.posicao}</span> {j.nome}</td><td><NomeClube clube={jogo.clube(p.clubeId)} tamanho={16} curto /></td>
                    <td className="n">{dinheiro(p.valor)}</td><td className="n mudo">até {formatarDataCurta(p.expira)}</td>
                  </tr>
                ) : null;
              })}</tbody></table>
            )}
          </div>
        </div>
      )}

      {aba === 'noticias' && (
        (jogo.estado.transferencias ?? []).length === 0
          ? <p className="vazio">Nenhuma transferência ainda nesta carreira. Elas acontecem nas janelas de janeiro a abril e de julho.</p>
          : (
            <table>
              <thead><tr><th>Data</th><th>Jogador</th><th>De</th><th>Para</th><th className="n">Valor</th></tr></thead>
              <tbody>{(jogo.estado.transferencias ?? []).slice(0, 120).map((t, i) => {
                const j = jogo.estado.jogadores[t.jogadorId];
                return (
                  <tr key={i} className={`${j ? 'clicavel' : ''} ${t.paraId === clube.id || t.deId === clube.id ? 'destaque' : ''}`} onClick={() => j && abrirJogador(j)}>
                    <td className="mudo">{formatarDataCurta(t.dia)}</td><td><span className="pos-tag">{t.posicao}</span> {t.nome} <span className="mudo">{t.geral}</span></td>
                    <td>{t.deId ? <NomeClube clube={jogo.clube(t.deId)} tamanho={16} curto /> : <span className="mudo">Livre</span>}</td>
                    <td><NomeClube clube={jogo.clube(t.paraId)} tamanho={16} curto /></td>
                    <td className="n">{t.valor ? dinheiro(t.valor) : 'Grátis'}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          )
      )}
    </>
  );
}

/** Resumo da situação e botões que abrem a conversa de negociação (tela própria, estilo mensagens). */
export function NegociacaoJogador({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  const meu = jogo.clubeDoGestor();
  const m = jogo.mercado;
  const [conversa, setConversa] = useState<TipoConversa | null>(null);
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);
  if (!meu) return null;
  const ehMeu = j.clubeId === meu.id;
  const livre = j.clubeId === null;
  const acordo = m.acordo(j.id);
  const proposta = (jogo.estado.propostas ?? []).find((p) => p.jogadorId === j.id);
  const agir = (r: { ok: boolean; motivo: string }) => { setRetorno(r); aoMudar(); };

  return (
    <div className="bloco negociacao">
      {ehMeu ? (
        <>
          <LeituraNegociacao jogo={jogo} j={j} />
          <p className="mudo">Valor de mercado: {dinheiro(m.valor(j))}. Para renovar, ele pede cerca de {dinheiro(jogo.demandaRenovacao(j))}/mês.</p>
          {proposta && (
            <button className="botao-conversa destaque" onClick={() => setConversa('venda')}>
              <span>💬</span><span><strong>{jogo.clube(proposta.clubeId).nomeCurto} quer comprar: {dinheiro(proposta.valor)}</strong><small>Abrir conversa para aceitar, pedir mais ou recusar</small></span>
            </button>
          )}
          <button className="botao-conversa" onClick={() => setConversa('renovacao')}>
            <span>💬</span><span><strong>Conversar sobre renovação</strong><small>Negocie salário e duração com o empresário</small></span>
          </button>
          <div className="linha-acoes">
            <button className={`btn ${m.aVenda(j.id) ? 'ativo' : ''}`} onClick={() => { m.alternarAVenda(j.id); agir({ ok: true, motivo: m.aVenda(j.id) ? 'Colocado à venda: clubes interessados vão mandar propostas nas janelas.' : 'Retirado da lista de venda.' }); }}>
              {m.aVenda(j.id) ? 'Tirar da venda' : 'Colocar à venda'}
            </button>
            <button className="btn perigo" onClick={() => agir(jogo.dispensar(j.id))}>Rescindir ({dinheiro(jogo.custoRescisao(j))})</button>
          </div>
        </>
      ) : (
        <>
          {!livre && !acordo && <LeituraNegociacao jogo={jogo} j={j} />}
          <p className="mudo">
            {livre ? `Sem clube: dá para contratar sem pagar transferência. ` : acordo ? `Valor acertado com o clube: ${dinheiro(acordo.valor)}, válido até ${formatarDataCurta(acordo.expira)}. ` : `Valor estimado pelo olheiro: ${dinheiro(m.valorVisto(j))}. `}
            {m.jogadorTopa(j) ? `${j.apelido} topa conversar.` : `${j.apelido} não demonstra interesse no seu clube agora.`}
            {!livre && !acordo && !m.janelaAtual() && <> <span className="neg">Janela fechada: abre em {formatarDataCurta(m.proximaJanela().inicio)}.</span></>}
          </p>
          <button className="botao-conversa destaque" onClick={() => setConversa(livre ? 'livre' : 'compra')}>
            <span>💬</span><span><strong>Iniciar conversa de negociação</strong><small>{livre || acordo ? 'Acerte salário e duração com o empresário' : `Fale com a diretoria do ${jogo.clube(j.clubeId!).nomeCurto} e depois com o jogador`}</small></span>
          </button>
          <div className="linha-acoes">
            <button className="btn" onClick={() => { m.alternarObservado(j.id); aoMudar(); }}>{m.observado(j.id) ? '★ Em observação' : '☆ Colocar em observação'}</button>
          </div>
        </>
      )}
      {retorno && <p className={`retorno ${retorno.ok ? 'pos' : 'neg'}`}>{retorno.motivo}</p>}
      {conversa && <ConversaNegociacao jogo={jogo} j={j} tipo={conversa} aoFechar={() => { setConversa(null); aoMudar(); }} aoMudar={aoMudar} />}
    </div>
  );
}

/** Cartão compacto de jogador para o mercado: o essencial à vista, o resto na ficha. */
export function CartaoJogador({ jogo, j, aoAbrir, aoObservar }: { jogo: Jogo; j: Jogador; aoAbrir: () => void; aoObservar: () => void }) {
  const m = jogo.mercado;
  const geral = jogo.overallVisto(j);
  const clube = j.clubeId ? jogo.clube(j.clubeId) : null;
  const topa = m.jogadorTopa(j);
  const faixa = geral >= 78 ? 'ouro' : geral >= 68 ? 'prata' : 'bronze';
  return (
    <div className={`cartao ${faixa}`} role="button" tabIndex={0} onClick={aoAbrir} onKeyDown={(e) => { if (e.key === 'Enter') aoAbrir(); }}>
      <div className="cartao-topo">
        <div className="cartao-geral"><span className="num">{geral}{jogo.conheceBem(j) ? '' : '*'}</span><span className="pos-tag">{j.posicao}</span></div>
        <FotoJogador jogo={jogo} j={j} tamanho={84} />
        <button className={`estrela ${m.observado(j.id) ? 'ativa' : ''}`} aria-label={m.observado(j.id) ? 'Deixar de observar' : 'Observar'} onClick={(e) => { e.stopPropagation(); aoObservar(); }}>{m.observado(j.id) ? '★' : '☆'}</button>
      </div>
      <div className="cartao-nome" title={j.nome}>{j.apelido}</div>
      <div className="cartao-clube-linha">{clube ? <><Escudo clube={clube} tamanho={26} /> {clube.nomeCurto}</> : <span className="pos">Sem clube</span>} · {jogo.idade(j)} anos</div>
      <div className="cartao-dados">
        <span><small>Potencial</small>{j.potEstimado[0]}–{j.potEstimado[1]}</span>
        <span><small>Valor</small>{clube ? dinheiro(m.valorVisto(j)) : 'Livre'}</span>
        <span><small>Pede</small>{dinheiro(m.salarioPedido(j))}</span>
        <span><small>Média</small>{notaMedia(j)?.toFixed(2) ?? '—'}</span>
      </div>
      <div className="cartao-rodape">
        {j.caracteristicas.slice(0, 2).map((c) => <span key={c} className="etiqueta estilo">{CARACTERISTICAS[c].nome}</span>)}
        <span className={`interesse ${topa ? 'sim' : 'nao'}`} title={topa ? 'Toparia conversar' : 'Não tem interesse no seu clube'}>{topa ? 'Aberto' : 'Não quer'}</span>
      </div>
    </div>
  );
}

export function LeituraNegociacao({ jogo, j }: { jogo: Jogo; j: Jogador }) {
  const l = jogo.mercado.leitura(j);
  const boatos = (jogo.estado.rumores ?? []).filter((r) => r.jogadorId === j.id);
  return (
    <div className="leitura-neg">
      <div><small>No elenco</small><strong>{l.importancia}</strong></div>
      <div><small>Momento</small><strong className={l.momento === 'Em alta' ? 'pos' : l.momento === 'Em baixa' ? 'neg' : ''}>{l.momento}</strong></div>
      {l.postura && <div><small>Postura do clube</small><strong className={l.tom}>{l.postura}</strong></div>}
      {l.faixa && <div><small>Deve pedir entre</small><strong>{dinheiro(l.faixa[0])} e {dinheiro(l.faixa[1])}</strong></div>}
      {boatos.length > 0 && <div className="boatos"><small>Na imprensa</small><span>{boatos.map((b) => `Ligado ao ${jogo.clube(b.clubeId).nomeCurto}`).join(' · ')}</span></div>}
    </div>
  );
}
