/** Central do elenco: a lista de um lado e a ficha completa de quem foi clicado do outro. Marcando a caixa, dá para agir em vários de uma vez. */
import { compararEstes } from './comparar';
import { BarraEnergia } from './barra-energia';
import { useEffect, useState, type MouseEvent } from 'react';
import { dinheiro } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { notaMedia } from './cartao-jogador';
import { Escudo, GanhoGeral, Segmentado } from './componentes';
import { GavetaJogador, type AbaFicha } from './detalhes';
import { FotoJogador } from './foto';
import { ConversaNegociacao } from './negociacao';
import { ContratosNoFim } from './contratos';
import { situacao } from './painel-jogador';
import type { PropsTela } from './telas';

const ORDEM = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'];
const SETORES: [string, string[]][] = [['Goleiros', ['GOL']], ['Defesa', ['LD', 'ZAG', 'LE']], ['Meio-campo', ['VOL', 'MC', 'MEI']], ['Ataque', ['PD', 'PE', 'ATA']]];
type Visao = 'geral' | 'fisico' | 'temporada' | 'contratos' | 'treino';
/** Cada visão mostra só duas informações por jogador; o resto está na ficha ao lado. */
const VISOES: { v: Visao; rotulo: string; aba: AbaFicha }[] = [{ v: 'geral', rotulo: 'Geral', aba: 'atributos' }, { v: 'fisico', rotulo: 'Físico', aba: 'atributos' }, { v: 'temporada', rotulo: 'Temporada', aba: 'carreira' }, { v: 'contratos', rotulo: 'Contratos', aba: 'contrato' }, { v: 'treino', rotulo: 'Treino', aba: 'treino' }];

export function CentralElenco({ jogo, abrirJogador, atualizar }: PropsTela) {
  const clube = jogo.clubeDoGestor()!, elenco = jogo.elenco(clube.id), m = jogo.mercado, temporada = jogo.estado.temporada;
  const [visao, setVisao] = useState<Visao>('geral'), [ordem, setOrdem] = useState<'posicao' | 'geral' | 'idade' | 'dado'>('posicao'), [aberto, setAberto] = useState<string | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set()), [menu, setMenu] = useState<{ x: number; y: number; j: Jogador } | null>(null), [renovar, setRenovar] = useState<Jogador | null>(null), [aviso, setAviso] = useState(''), [volta, setVolta] = useState<Jogador | null>(null);
  useEffect(() => { const f = () => setMenu(null); window.addEventListener('click', f); window.addEventListener('scroll', f, true); return () => { window.removeEventListener('click', f); window.removeEventListener('scroll', f, true); }; }, []);

  const [verFim, setVerFim] = useState(false), [soFim, setSoFim] = useState(false), noFim = jogo.contratos.vencendo(), decidir = jogo.contratos.pendentes();
  const alternar = (id: string) => setMarcados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const emLote = (vender: boolean) => { let n = 0; for (const id of marcados) if (m.aVenda(id) !== vender) { m.alternarAVenda(id); n++; } setAviso(vender ? `${n} à venda. ${m.janelaAtual() ? 'As primeiras propostas chegam amanhã' : 'As propostas chegam quando a janela abrir'}, em Notificações.` : `${n} fora da lista de vendas.`); setMarcados(new Set()); atualizar(); };
  const [sair, setSair] = useState<string[] | null>(null), conta = sair ? jogo.contaDaDispensa(sair) : null, bloquearLote = () => { let n = 0; for (const id of marcados) if (!m.bloqueado(id)) { m.alternarBloqueio(id); n++; } setAviso(`${n} ${n === 1 ? 'jogador não ouve' : 'jogadores não ouvem'} mais propostas.`); setMarcados(new Set()); atualizar(); };
  const dados = (j: Jogador): [string, string, number, string?] => {
    if (visao === 'fisico') return [`${Math.round(j.condicao)}%`, `moral ${Math.round(j.moral)}`, j.condicao, j.condicao < 70 ? 'neg' : ''];
    if (visao === 'temporada') { const n = notaMedia(j); return [`${j.temporada.jogos} j, ${j.temporada.gols} g, ${j.temporada.assistencias} a`, n ? `nota ${n.toFixed(2).replace('.', ',')}` : 'sem nota', n ?? 0]; }
    if (visao === 'contratos') return [dinheiro(j.contrato?.salario ?? 0), j.contrato ? `até ${j.contrato.fim}` : 'sem contrato', j.contrato?.salario ?? 0, j.contrato && j.contrato.fim <= temporada ? 'neg' : ''];
    if (visao === 'treino') return j.aprendizado ? [jogo.treino.nome(j.aprendizado), `faltam ${jogo.treino.faltam(j)} dias`, 1000 - jogo.treino.faltam(j)] : ['', 'sem treino', 0];
    return [dinheiro(m.valor(j)), `potencial ${j.potEstimado[1]}`, m.valor(j)];
  };
  const porPosicao = (a: Jogador, b: Jogador) => ORDEM.indexOf(a.posicao) - ORDEM.indexOf(b.posicao) || overall(b) - overall(a);
  const lista = [...elenco].filter((x) => !soFim || jogo.contratos.vence(x)).sort(ordem === 'geral' ? (a, b) => overall(b) - overall(a) : ordem === 'idade' ? (a, b) => jogo.idade(a) - jogo.idade(b) : ordem === 'dado' ? (a, b) => dados(b)[2] - dados(a)[2] : porPosicao);
  const grupos: [string, Jogador[]][] = ordem === 'posicao' ? SETORES.map(([n, p]) => [n, lista.filter((j) => p.includes(j.posicao))]) : [['', lista]];
  const fora = jogo.negocios.emprestadosPorMim();
  const j = elenco.find((x) => x.id === aberto) ?? fora.find((x) => x.id === aberto) ?? [...elenco].sort(porPosicao)[0], folha = folhaSalarial(elenco), acabando = elenco.filter((x) => x.contrato && x.contrato.fim <= temporada).length;
  const abrirMenu = (e: MouseEvent, x: Jogador) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX, y: e.clientY, j: x }); };

  return (
    <div className="el">
      <section className="el-lista" aria-label="Elenco">
        <header>
          <div className="el-topo"><h1>Elenco</h1><p>{elenco.length} jogadores. Folha de {dinheiro(folha)}, limite {dinheiro(clube.financas.limiteFolha)}.</p></div>
          {acabando > 0 && <div className={`el-fim${decidir.length ? ' pendente' : ''}`}><span className="el-fim-fotos">{(decidir.length ? decidir : noFim).slice(0, 5).map((x) => <FotoJogador key={x.id} jogo={jogo} j={x} tamanho={36} />)}</span><strong>{decidir.length ? `${decidir.length} ${decidir.length === 1 ? 'contrato no fim espera' : 'contratos no fim esperam'} sua decisão` : `${acabando} ${acabando === 1 ? 'contrato acaba' : 'contratos acabam'} neste ano, tudo decidido`}</strong><button className={`btn${decidir.length ? ' primario' : ''}`} onClick={() => setVerFim(true)}>{decidir.length ? 'Decidir' : 'Ver'}</button><button className={`chip${soFim ? ' ativo' : ''}`} aria-pressed={soFim} onClick={() => setSoFim(!soFim)}>{soFim ? 'Mostrar todos' : 'Só eles'}</button></div>}
          <Segmentado opcoes={VISOES.map(({ v, rotulo }) => ({ v, rotulo }))} valor={visao} aoMudar={setVisao} />
          <div className="el-linha">{marcados.size > 0 ? <><strong>{marcados.size} marcado{marcados.size > 1 ? 's' : ''}</strong>{marcados.size > 1 && marcados.size <= 4 && <button className="btn" onClick={() => compararEstes([...marcados])}>Comparar</button>}<button className="btn" onClick={() => emLote(true)}>Pôr à venda</button><button className="btn" onClick={() => emLote(false)}>Tirar da venda</button><button className="btn" title="Recusa sozinho as propostas por eles" onClick={bloquearLote}>Não ouvir propostas</button><button className="btn perigo" onClick={() => setSair([...marcados])}>Dispensar</button><button className="link" onClick={() => setMarcados(new Set(lista.map((x) => x.id)))}>Marcar todos</button><button className="link" onClick={() => setMarcados(new Set())}>Limpar</button></> : <><label>Ordenar <select value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)}><option value="posicao">Por posição</option><option value="geral">Por geral</option><option value="idade">Mais jovens</option><option value="dado">{{ geral: 'Mais valiosos', fisico: 'Mais descansados', temporada: 'Melhor nota', contratos: 'Maior salário', treino: 'Treino mais perto do fim' }[visao]}</option></select></label>{aviso && <span className="pos" role="status">{aviso}</span>}</>}</div>
        </header>
        {grupos.map(([n, l]) => l.length > 0 && <div key={n}>{n && <h3>{n}</h3>}{l.map((x) => { const [a, b, , tom] = dados(x), sit = situacao(x), o = overall(x); return (
          <div key={x.id} className={`el-item${x.id === j?.id ? ' ativa' : ''}${marcados.has(x.id) ? ' marcada' : ''}`} onContextMenu={(e) => abrirMenu(e, x)}>
            <input type="checkbox" aria-label={`Marcar ${x.apelido}`} checked={marcados.has(x.id)} onChange={() => alternar(x.id)} />
            <button onClick={() => setAberto(x.id)} aria-current={x.id === j?.id ? 'true' : undefined}><FotoJogador jogo={jogo} j={x} tamanho={46} /><span><strong>{x.apelido}</strong><small>{sit ? <span className="neg">{sit}</span> : `${x.posicao}, ${jogo.idade(x)} anos`}{jogo.contratos.vence(x) && !jogo.pre.de(x.id) && <em className="fim">{jogo.contratos.naoRenova(x) ? 'Não renova' : `Contrato até dez/${String(temporada).slice(2)}`}</em>}{m.aVenda(x.id) && <em>À venda</em>}{m.bloqueado(x.id) && <em>Inegociável</em>}{jogo.pre.de(x.id) && <em>Vai para o {jogo.clube(jogo.pre.de(x.id)!.paraId).nomeCurto}</em>}</small></span><span className="el-dado">{visao === 'fisico' ? <><BarraEnergia v={x.condicao} />{x.ritmo !== undefined ? <BarraEnergia tipo="ritmo" v={x.ritmo} /> : <small>{b}</small>}</> : <><span className={tom}>{a}</span><small>{b}</small></>}</span><span className="el-geral"><b className={`nota ${faixaNota(o)}`}>{o}</b><GanhoGeral jogo={jogo} j={x} /></span></button>
          </div>); })}</div>)}
        {fora.length > 0 && <div><h3>Emprestados a outros clubes</h3>{fora.map((x) => { const c = jogo.clube(x.clubeId!), n = notaMedia(x), g = jogo.ganhoGeral(x).temporada; return (
          <div key={x.id} className={`el-item emprestado${x.id === j?.id ? ' ativa' : ''}`}>
            <span className="seta-emp" title={`Emprestado ao ${c.nomeCurto}`}>→<Escudo clube={c} tamanho={30} /></span>
            <button onClick={() => setAberto(x.id)} aria-current={x.id === j?.id ? 'true' : undefined}><FotoJogador jogo={jogo} j={x} tamanho={46} /><span><strong>{x.apelido}</strong><small title={x.emprestimo!.papel === 'titular' ? 'Combinado: joga como titular' : undefined}>{x.posicao}, {c.nomeCurto}</small></span><span className="el-dado"><b>{x.temporada.jogos} {x.temporada.jogos === 1 ? 'jogo' : 'jogos'}</b><small>{n ? `nota ${n.toFixed(2).replace('.', ',')}` : 'sem nota'}</small></span><span className="el-geral"><b className={`nota ${faixaNota(Math.round(overall(x)))}`}>{Math.round(overall(x))}</b>{g > 0 && <small className="pos">+{g}</small>}</span></button>
            <button className="btn mini" onClick={() => setVolta(x)} title={`Chamar ${x.apelido} de volta`}>Trazer</button>
          </div>); })}</div>}
      </section>
      {j && <GavetaJogador key={`${j.id}${visao}`} jogo={jogo} jogador={j} fixa abaInicial={VISOES.find((x) => x.v === visao)!.aba} aoFechar={() => setAberto(null)} aoMudar={atualizar} />}

      {menu && <div className="menu-contexto" style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.min(menu.y, window.innerHeight - 220) }} role="menu" onClick={(e) => e.stopPropagation()}>
        <strong>{menu.j.apelido}</strong>
        <button role="menuitem" onClick={() => { abrirJogador(menu.j); setMenu(null); }}>Abrir ficha por cima</button>
        <button role="menuitem" onClick={() => { setRenovar(menu.j); setMenu(null); }}>Conversar sobre renovação</button>
        <button role="menuitem" onClick={() => { m.alternarAVenda(menu.j.id); setMenu(null); atualizar(); }}>{m.aVenda(menu.j.id) ? 'Tirar da venda' : 'Pôr à venda'}</button>
        <button role="menuitem" onClick={() => { m.alternarBloqueio(menu.j.id); setMenu(null); atualizar(); }}>{m.bloqueado(menu.j.id) ? 'Voltar a ouvir propostas' : 'Não ouvir propostas'}</button>
        <button role="menuitem" onClick={() => { alternar(menu.j.id); setMenu(null); }}>{marcados.has(menu.j.id) ? 'Desmarcar' : 'Marcar para agir em grupo'}</button>
        <button role="menuitem" className="neg" onClick={() => { setSair([menu.j.id]); setMenu(null); }}>Dispensar</button>
      </div>}
      {sair && conta && <div className="veu" onClick={() => setSair(null)}><div className="janela estreita" role="dialog" aria-label="Confirmar dispensa" onClick={(e) => e.stopPropagation()}>
        <h2>Dispensar {conta.quantos === 1 ? elenco.find((x) => x.id === sair[0])?.apelido : `${conta.quantos} jogadores`}?</h2>
        <div className="sair-fotos">{sair.slice(0, 12).map((id) => elenco.find((x) => x.id === id)).map((x) => x && <span key={x.id}><FotoJogador jogo={jogo} j={x} tamanho={54} /><small>{x.apelido}</small></span>)}{sair.length > 12 && <span className="mudo">e mais {sair.length - 12}</span>}</div>
        {conta.motivo ? <p className="neg">{conta.motivo}</p> : <p>O clube paga <strong>{dinheiro(conta.custo)}</strong> em rescisões e a folha cai <strong>{dinheiro(conta.folha)}</strong> por mês. Não dá para desfazer.</p>}
        <div className="linha-acoes"><button className="btn perigo" disabled={!!conta.motivo} onClick={() => { setAviso(jogo.dispensarVarios(sair).motivo); setSair(null); setMarcados(new Set()); atualizar(); }}>Dispensar</button><button className="btn primario" onClick={() => setSair(null)}>Manter no elenco</button></div></div></div>}
      {volta && <div className="veu" onClick={() => setVolta(null)}><div className="janela estreita" role="dialog" aria-label={`Chamar ${volta.apelido} de volta`} onClick={(e) => e.stopPropagation()}><div className="volta-emp"><Escudo clube={jogo.clube(volta.clubeId!)} tamanho={46} /><span className="seta-emp">→</span><FotoJogador jogo={jogo} j={volta} tamanho={64} /><span className="seta-emp">→</span><Escudo clube={clube} tamanho={46} /></div>
        <h2>Chamar {volta.apelido} de volta?</h2><p>O {jogo.clube(volta.clubeId!).nomeCurto} recebe <strong>{dinheiro(jogo.negocios.taxaDeRetorno(volta))}</strong> para liberar antes da hora, e o salário dele volta inteiro para a sua folha.{!m.janelaAtual() && ' Com a janela aberta, sai mais barato.'}</p>
        <div className="linha-acoes"><button className="btn primario" onClick={() => { setAviso(jogo.negocios.chamarDeVolta(volta.id).motivo); setVolta(null); atualizar(); }}>Pagar e trazer</button><button className="btn" onClick={() => setVolta(null)}>Deixar lá</button></div></div></div>}
      {verFim && <ContratosNoFim jogo={jogo} aoFechar={() => setVerFim(false)} aoRenovar={(x) => { setVerFim(false); setRenovar(x); }} aoVer={(x) => { setVerFim(false); setAberto(x.id); }} aoMudar={(t) => { setAviso(t); atualizar(); }} />}
      {renovar && <ConversaNegociacao jogo={jogo} j={renovar} tipo="renovacao" aoFechar={() => { setRenovar(null); atualizar(); }} aoMudar={atualizar} />}
    </div>
  );
}
