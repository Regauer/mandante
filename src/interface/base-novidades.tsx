/** Base: olheiros pelo mundo (bandeiras e fichas para virar), torneio de juniores e quem saiu daqui. */
import { useState } from 'react';
import { DURACOES_CACA, PERFIS_CACA } from '../aplicacao/caca-talentos';
import { FASES_COPINHA } from '../aplicacao/copinha';
import { dinheiro } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type CartaDaBase, type JogoDaCopinha } from '../nucleo/entidades/tipos';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Bandeira } from './bandeira';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { tocar, toque } from './sons';
import type { PropsTela } from './telas';

const NOMES_ATR: Record<string, string> = { drible: 'drible', agilidade: 'agilidade', criatividade: 'criatividade', passe: 'passe', primeiroToque: 'domínio', visao: 'visão', determinacao: 'determinação', compostura: 'frieza', desarme: 'desarme', posicionamento: 'posicionamento', marcacao: 'marcação', antecipacao: 'antecipação', velocidade: 'velocidade', forca: 'força', aceleracao: 'arranque', cabeceio: 'cabeceio', impulsao: 'impulsão' };
const Estrelas = ({ n }: { n: number }) => <span className="estrelas" role="img" aria-label={`${n} de 5`}>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < n ? 'cheia' : ''} />)}</span>;

export function CacarTalentos({ jogo, atualizar }: PropsTela) {
  const K = jogo.caca, paises = K.paises(), regioes = ['Todos', ...new Set(paises.map((p) => p.regiao))], [regiao, setRegiao] = useState('Todos'), [pais, setPais] = useState(paises[0]?.pais ?? ''), [perfil, setPerfil] = useState('todos'), [dur, setDur] = useState(1), [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null);
  const p = paises.find((x) => x.pais === pais), vagas = K.vagas(), livres = vagas - K.missoes.length, prox = K.proximaVaga(), hoje = jogo.estado.dia, lista = paises.filter((x) => regiao === 'Todos' || x.regiao === regiao), perf = PERFIS_CACA.find((x) => x.id === perfil), agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); tocar(r.ok ? 'confirma' : 'aviso'); atualizar(); };
  return (
    <div className="caca">
      {K.cartas.length > 0 && <section className="caca-cartas" aria-label="Fichas dos olheiros">{K.cartas.map((c) => <Ficha key={c.id} c={c} jogo={jogo} atualizar={atualizar} agir={agir} />)}</section>}
      {aviso && <p className={`retorno ${aviso.ok ? 'pos' : 'neg'}`} role="status">{aviso.motivo}</p>}
      <section className="caca-olheiros" aria-label="Olheiros da base">
        {Array.from({ length: vagas }, (_, i) => K.missoes[i]).map((m, i) => m ? <div key={m.id} className="caca-viagem"><Bandeira pais={m.pais} tamanho={36} /><span><strong>{m.pais}</strong><small>Volta em {formatarDataCurta(m.fim)}</small><i><b style={{ width: `${Math.round(((hoje - m.inicio) / (m.fim - m.inicio)) * 100)}%` }} /></i></span></div> : <div key={i} className="caca-viagem livre"><span><strong>Olheiro livre</strong><small>Escolha um país</small></span></div>)}
        {prox && <div className="caca-viagem trancado"><span><strong>Mais um olheiro</strong><small>Estrutura da base no nível {prox}</small></span></div>}
      </section>
      <section className="caca-mundo">
        <div className="chips">{regioes.map((r) => <button key={r} className={`chip${regiao === r ? ' ativo' : ''}`} aria-pressed={regiao === r} onClick={() => setRegiao(r)}>{r}</button>)}</div>
        <div className="caca-paises">{lista.map((x) => { const la = K.missoes.some((m) => m.pais === x.pais); return <button key={x.pais} aria-pressed={x.pais === pais} className={la ? 'viajando' : ''} onClick={() => { toque('soltar'); setPais(x.pais); setAviso(null); }}><Bandeira pais={x.pais} tamanho={72} titulo={false} /><span>{x.pais}</span><Estrelas n={x.forca} /></button>; })}</div>
      </section>
      <aside className="caca-lado">
        {p && <section className="caca-plano"><header><Bandeira pais={p.pais} tamanho={96} titulo={false} /><div><h2>{p.pais}</h2><Estrelas n={p.forca} /><small>{p.escola ? `${p.escola.nome}: ${p.escola.atr.map((a) => NOMES_ATR[a] ?? a).join(', ')}` : 'Escola variada'}</small></div></header>
          <div className="caca-linha"><span>Procurar</span><div className="chips">{PERFIS_CACA.map((x) => <button key={x.id} className={`chip${perfil === x.id ? ' ativo' : ''}`} aria-pressed={perfil === x.id} title={x.texto} onClick={() => setPerfil(x.id)}>{x.nome}</button>)}</div></div>
          <div className="caca-linha"><span>Tempo</span><div className="caca-tempos">{DURACOES_CACA.map((d, i) => <button key={d.dias} aria-pressed={dur === i} onClick={() => setDur(i)}><strong>{d.nome}</strong><small>{d.dias} dias, {d.achados[0]} a {d.achados[1]} fichas</small></button>)}</div></div>
          {perf?.texto && <p className="mudo">{perf.texto}</p>}
          <button className="btn primario grande-btn" disabled={livres <= 0} title={livres <= 0 ? 'Todos os olheiros estão viajando' : undefined} onClick={() => agir(K.enviar(p.pais, perfil, dur))}>Mandar olheiro por {dinheiro(K.custo(p.pais, dur))}</button></section>}
      </aside>
    </div>
  );
}

/** Ficha fechada com a bandeira nas costas; ao virar, mostra o garoto. */
function Ficha({ c, jogo, atualizar, agir }: { c: CartaDaBase; jogo: PropsTela['jogo']; atualizar: () => void; agir: (r: { ok: boolean; motivo: string }) => void }) {
  const j = c.jogador, o = Math.round(overall(j)), brilho = jogo.caca.brilho(c);
  if (!c.vista) return <button className="carta-base fechada" onClick={() => { jogo.caca.virar(c.id); tocar(brilho === 'joia' ? 'conquista' : brilho === 'boa' ? 'nivel' : 'pagina'); atualizar(); }}><Bandeira pais={c.pais} tamanho={104} titulo={false} /><strong>{c.pais}</strong><span>Virar ficha</span></button>;
  return (
    <article className={`carta-base aberta ${brilho}`}>
      <header><b className={`nota ${faixaNota(o)}`}>{o}</b><Bandeira pais={j.nacionalidade} tamanho={34} /></header><FotoJogador jogo={jogo} j={j} tamanho={66} />
      <strong>{j.apelido}</strong><span>{NOME_POSICAO[j.posicao]}, {jogo.idade(j)} anos</span><span className="ficha-teto">{brilho === 'joia' ? 'Joia! ' : ''}Pode chegar a <b>{j.potEstimado[1]}</b></span>
      <div className="linha-acoes"><button className="btn primario" onClick={() => agir(jogo.caca.trazer(c.id))} title="Luvas da família">Trazer, {dinheiro(jogo.caca.luvas(j))}</button><button className="link" onClick={() => { jogo.caca.deixar(c.id); atualizar(); }}>Deixar</button></div>
    </article>
  );
}

export function Copinha({ jogo }: PropsTela) {
  const T = jogo.copinha, c = T.atual, gid = jogo.estado.gestor.clubeId!, dias = T.dias(), passou = dias[4] < jogo.estado.dia;
  const lado = (j: JogoDaCopinha, l: 0 | 1) => { const id = l ? j.b : j.a, venceu = (j.penaltis ?? j.placar)[l] > (j.penaltis ?? j.placar)[1 - l]; return <div className={`${venceu ? 'venceu' : ''}${id === gid ? ' meu' : ''}`}><Escudo clube={jogo.clube(id)} tamanho={24} /><span>{jogo.clube(id).nomeCurto}</span><b className="num">{j.placar[l]}{j.penaltis && <small> ({j.penaltis[l]})</small>}</b></div>; };
  return (
    <div className="copinha">
      <header><div><h2>{T.nome()}</h2><p className="mudo">{c?.temporada === jogo.estado.temporada && !c.campeao ? `Próximo jogo em ${formatarDataCurta(dias[c.fases.length] ?? dias[4])}` : passou ? 'Volta em janeiro, com a sua base em campo.' : `Começa em ${formatarDataCurta(dias[0])}. Joga quem estiver na base.`}</p></div>{c?.campeao && <div className={`copinha-campeao${c.campeao === gid ? ' meu' : ''}`}><Escudo clube={jogo.clube(c.campeao)} tamanho={52} /><span><small>Campeão de {c.temporada}</small><strong>{jogo.clube(c.campeao).nomeCurto}</strong></span></div>}</header>
      {c && c.fases.length > 0 ? <div className="copinha-chave">{c.fases.map((f, i) => <section key={i}><h3>{FASES_COPINHA[i]}</h3>{[...f].sort((a, b) => Number(b.a === gid || b.b === gid) - Number(a.a === gid || a.b === gid)).map((j) => <article key={j.a} className={j.a === gid || j.b === gid ? 'do-meu' : ''}>{lado(j, 0)}{lado(j, 1)}{!!j.gols?.length && <small>{[...new Set(j.gols)].map((id) => { const n = jogo.base().find((x) => x.id === id)?.apelido ?? jogo.estado.jogadores[id]?.apelido, q = j.gols!.filter((x) => x === id).length; return n && `${n}${q > 1 ? ` ${q}` : ''}`; }).filter(Boolean).join(', ')}</small>}</article>)}</section>)}</div>
        : <p className="vazio">São 32 clubes em mata-mata, com jogos a cada três dias. Cada fase vencida rende dinheiro e mostra mais dos seus garotos.</p>}
    </div>
  );
}

export function Crias({ jogo, abrirJogador }: PropsTela) {
  const gid = jogo.estado.gestor.clubeId!, l = Object.values(jogo.estado.jogadores).filter((j) => j.daBaseDe === gid).sort((a, b) => overall(b) - overall(a)), casa = l.filter((j) => j.clubeId === gid).length, jogos = l.reduce((s, j) => s + (j.jogosPeloClube ?? 0), 0);
  if (!l.length) return <p className="vazio">Quem você subir da base aparece aqui para sempre, mesmo jogando em outro clube.</p>;
  return (
    <div className="crias"><div className="crias-numeros"><span><b className="num">{l.length}</b> subiram</span><span><b className="num">{casa}</b> ainda no clube</span><span><b className="num">{jogos}</b> jogos por aqui</span></div>
      <div className="ba-cartas largas">{l.map((j) => { const o = Math.round(overall(j)), c = j.clubeId ? jogo.clube(j.clubeId) : null; return <button key={j.id} className="ba-carta" onClick={() => abrirJogador(j)}><b className={`nota ${faixaNota(o)}`}>{o}</b><Bandeira pais={j.nacionalidade} tamanho={26} /><FotoJogador jogo={jogo} j={j} tamanho={74} /><strong>{j.apelido}</strong><small>{j.posicao}, {jogo.idade(j)} anos</small><span className="crias-clube">{c ? <><Escudo clube={c} tamanho={20} /> {c.nomeCurto}</> : 'Sem clube'}</span><small>{j.jogosPeloClube ?? 0} jogos por aqui</small></button>; })}</div></div>
  );
}
