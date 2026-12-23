/** Você: nível, talentos, desafios do mês e próximas marcas. */
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { nivelDesafio, TALENTOS } from '../aplicacao/vivencia';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Icone } from './icones';
import { LogoCompeticao } from './logo-competicao';
import type { PropsTela } from './telas';

export function BarraNivel({ jogo }: { jogo: Jogo }) {
  const n = jogo.vivencia.nivel();
  return <div className="nivel"><span className="nivel-num">{n.nivel}</span><div><strong>Nível {n.nivel}</strong><div className="barra gorda"><span style={{ width: `${Math.round((n.xp / n.falta) * 100)}%` }} /></div><small className="mudo">Faltam {n.falta - n.xp} de experiência para o nível {n.nivel + 1}</small></div></div>;
}
const ROTULO_NIVEL = { comum: '', medio: 'Médio', dificil: 'Difícil' };
export function ListaDesafios({ jogo }: { jogo: Jogo }) {
  const ds = jogo.estado.desafios ?? [];
  if (!ds.length) return <p className="mudo">Os próximos desafios aparecem quando houver jogos marcados no mês.</p>;
  return (
    <div className="desafios">{ds.map((d) => { const v = d.feito ? d.alvo : jogo.vivencia.progresso(d); return (
      <div key={d.id} className={`desafio ${d.feito ? 'feito' : ''} ${nivelDesafio(d)}`}>
        <span className="desafio-selo">{d.feito ? '✓' : `${v}/${d.alvo}`}</span>
        <div><strong>{d.titulo}{nivelDesafio(d) !== 'comum' && <em>{ROTULO_NIVEL[nivelDesafio(d)]}</em>}</strong><span className="mudo">{jogo.vivencia.textoDesafio(d)} até {formatarDataCurta(d.ate)}</span><div className="barra gorda"><span style={{ width: `${(v / d.alvo) * 100}%` }} /></div></div>
        <b className="pos">{d.feito ? 'Ganhou ' : ''}{dinheiro(d.premio)}</b>
      </div>); })}</div>
  );
}
export function ListaMetas({ jogo, compacta }: { jogo: Jogo; compacta?: boolean }) {
  const metas = jogo.metas.lista(), extra = metas.filter((m) => m.estado === 'cumprida').reduce((s, m) => s + m.verba, 0);
  if (!metas.length) return <p className="mudo">{jogo.estado.calendario.temporadaEncerrada ? 'A temporada acabou. Os objetivos do próximo ano chegam na virada.' : 'A diretoria define as metas quando você assume um clube.'}</p>;
  return (
    <>
      {metas[0].motivo && <p className="metas-motivo">{metas[0].motivo}</p>}
      <div className={`metas ${compacta ? 'compacta' : ''}`}>{metas.map((m) => { const p = jogo.metas.progresso(m); return (
        <div key={m.id} className={`mt ${m.estado} ${m.tipo}`}>
          <span className="mt-icone">{m.estado === 'cumprida' ? '✓' : m.estado === 'falhou' ? '✕' : m.ref ? <LogoCompeticao jogo={jogo} id={m.ref} tamanho={30} /> : <Icone nome="alvo" tamanho={24} />}</span>
          <div><strong>{m.titulo}</strong><span>{m.texto}</span><small className="mudo">{m.estado === 'cumprida' ? 'Cumprida' : m.estado === 'falhou' ? 'Não deu desta vez' : p.texto}</small></div>
          <div className="mt-premio"><b>{dinheiro(m.premio)}</b><small>+{dinheiro(m.verba)} de verba</small></div>
        </div>); })}</div>
      {extra > 0 && <p className="metas-soma">Já garantido para a verba da próxima temporada: <b className="pos">{dinheiro(extra)}</b></p>}
    </>
  );
}
export function ListaMarcos({ jogo }: { jogo: Jogo }) {
  const ms = jogo.vivencia.marcos();
  if (!ms.length) return <p className="mudo">Jogue algumas partidas e as marcas mais próximas aparecem aqui.</p>;
  return <div className="marcos">{ms.map((m) => <div key={m.texto}><span>{m.texto}</span><b>{m.feito}/{m.alvo}</b><div className="barra gorda"><span style={{ width: `${(m.feito / m.alvo) * 100}%` }} /></div></div>)}</div>;
}

export function GestorTela({ jogo, atualizar }: PropsTela) {
  const n = jogo.vivencia.nivel();
  const [retorno, setRetorno] = useState('');
  return (
    <>
      <div className="cabecalho"><div><h1>{jogo.estado.gestor.nome}</h1><p className="lead" style={{ margin: 0 }}>Vitórias, desafios e conquistas dão experiência. Cada nível vale um ponto de talento.</p></div><BarraNivel jogo={jogo} /></div>
      <section className="bloco">
        <div className="cabecalho" style={{ marginBottom: 10 }}><h2 style={{ margin: 0 }}>Talentos</h2><span className={`selo ${n.pontos > 0 ? 'aberta' : ''}`}>{n.pontos > 0 ? `${n.pontos} ponto(s) para usar` : 'Sem pontos agora'}</span></div>
        <div className="talentos">{TALENTOS.map((t) => { const v = jogo.estado.gestor.talentos?.[t.id] ?? 0; return (
          <div key={t.id} className={`talento ${v ? 'tem' : ''}`}><span className="talento-icone"><Icone nome={`t-${t.id}`} tamanho={26} /></span><strong>{t.nome}</strong><p>{t.texto}</p>
            <div className="talento-pe"><span className="pinos" aria-label={`Nível ${v} de ${t.max}`}>{Array.from({ length: t.max }, (_, i) => <i key={i} className={i < v ? 'cheio' : ''} />)}</span>
              <button className={`btn ${n.pontos > 0 && v < t.max ? 'primario' : ''}`} disabled={n.pontos < 1 || v >= t.max} onClick={() => { setRetorno(jogo.vivencia.melhorar(t.id).motivo); atualizar(); }}>{v >= t.max ? 'Completo' : 'Melhorar'}</button></div></div>); })}</div>
        {retorno && <p className="retorno pos">{retorno}</p>}
      </section>
      <section className="bloco" style={{ marginTop: 16 }}><h2>Metas da temporada</h2><ListaMetas jogo={jogo} /></section>
      <div className="grade grade-2" style={{ marginTop: 16 }}><section className="bloco"><h2>Desafios do mês</h2><ListaDesafios jogo={jogo} /></section><section className="bloco"><h2>Quase lá</h2><ListaMarcos jogo={jogo} /></section></div>
    </>
  );
}
