/** Você: nível, talentos, desafios do mês e próximas marcas. */
import { aparenciaDe, ListaDeTecnicos, TECNICOS_REAIS } from './tecnicos-reais';
import { TRACOS } from '../aplicacao/tracos-tecnico';
import { EscolhaDeTracos } from './tracos';
import { Ajuda } from './dicas';
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { nivelDesafio, TALENTOS } from '../aplicacao/vivencia';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Escudo, Janela } from './componentes';
import { Icone } from './icones';
import { SonhoDaCarreira } from './sonho';
import type { AparenciaTecnico } from '../nucleo/entidades/tipos';
import { Cracha, EditorTecnico } from './criar-tecnico';
import { RetratoTecnico, tecnicoDe } from './tecnico';
import { LogoCompeticao } from './logo-competicao';
import type { PropsTela } from './telas';

export function BarraNivel({ jogo }: { jogo: Jogo }) {
  const n = jogo.vivencia.nivel();
  return <div className="nivel" title={`Faltam ${n.falta - n.xp} de experiência para o nível ${n.nivel + 1}`}><span className="nivel-num">{n.nivel}</span><div><strong>Nível {n.nivel}</strong><div className="barra gorda"><span style={{ width: `${Math.round((n.xp / n.falta) * 100)}%` }} /></div></div></div>;
}
const ROTULO_NIVEL = { comum: '', medio: 'Médio', dificil: 'Difícil' };
export function ListaDesafios({ jogo, atualizar }: { jogo: Jogo; atualizar?: () => void }) {
  const ds = jogo.estado.desafios ?? [];
  if (!ds.length) return <p className="mudo">Os próximos desafios aparecem quando houver jogos marcados no mês.</p>;
  return (
    <div className="desafios">{ds.map((d) => { const v = d.feito ? d.alvo : jogo.vivencia.progresso(d); return (
      <div key={d.id} title={`${d.titulo}: até ${formatarDataCurta(d.ate)}`} className={`desafio ${d.feito ? 'feito' : ''} ${nivelDesafio(d)}`}>
        <span className="desafio-selo">{d.feito ? '✓' : `${v}/${d.alvo}`}</span>
        <div><strong>{jogo.vivencia.textoDesafio(d)}{nivelDesafio(d) !== 'comum' && <em>{ROTULO_NIVEL[nivelDesafio(d)]}</em>}</strong><div className="barra gorda"><span style={{ width: `${(v / d.alvo) * 100}%` }} /></div></div>
        <b className="pos">{d.feito ? 'Ganhou ' : ''}{dinheiro(d.premio)}</b>{atualizar && jogo.vivencia.podeTrocar(d) && <button className="link" title="Uma troca por mês em cada nível" onClick={() => { jogo.vivencia.trocarDesafio(d.id, nivelDesafio(d)); atualizar(); }}>Trocar</button>}
      </div>); })}</div>
  );
}
export function ListaMetas({ jogo, compacta }: { jogo: Jogo; compacta?: boolean }) {
  const metas = jogo.metas.lista(), extra = metas.filter((m) => m.estado === 'cumprida').reduce((s, m) => s + m.verba, 0);
  if (!metas.length) return <p className="mudo">{jogo.estado.calendario.temporadaEncerrada ? 'A temporada acabou. Os objetivos do próximo ano chegam na virada.' : 'A diretoria define as metas quando você assume um clube.'}</p>;
  return (
    <>
      {metas[0].motivo && !compacta && <p className="metas-motivo">{metas[0].motivo}</p>}
      <div className={`metas ${compacta ? 'compacta' : ''}`}>{metas.map((m) => { const p = jogo.metas.progresso(m); return (
        <div key={m.id} className={`mt ${m.estado} ${m.tipo}`} title={m.titulo}>
          <span className="mt-icone">{m.estado === 'cumprida' ? '✓' : m.estado === 'falhou' ? '✕' : m.ref ? <LogoCompeticao jogo={jogo} id={m.ref} tamanho={30} /> : <Icone nome="alvo" tamanho={24} />}</span>
          <div><strong>{m.texto}</strong><small className="mudo">{m.estado === 'cumprida' ? 'Cumprida' : m.estado === 'falhou' ? 'Não deu desta vez' : p.texto}</small></div>
          <div className="mt-premio"><b title={`Prêmio na hora, e mais ${dinheiro(m.verba)} de verba na próxima temporada`}>{dinheiro(m.premio)}</b></div>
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

const ALCANCE = { possivel: 'Ao seu alcance', perto: 'Falta pouco', acima: 'Ainda acima do seu nível' };
/** Seleções que o gestor gostaria de treinar: aumenta a chance do convite, sem garantir. */
function InteresseSelecoes({ jogo, atualizar }: { jogo: Jogo; atualizar: () => void }) {
  const C = jogo.selecoes.carreira, [aberta, setAberta] = useState(false), [busca, setBusca] = useState(''), limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const time = (id: string) => jogo.selecoes.time(id)!, lista = jogo.selecoes.ranking().map((x) => x.id).filter((id) => id !== C.meuId && limpo(time(id).nome).includes(limpo(busca)));
  return (
    <section className="bloco interesse-clubes">
      <div><h2>Seleções dos seus sonhos <Ajuda>Diga quais você gostaria de treinar. Não garante o convite, mas ajuda.</Ajuda></h2></div>
      <div className="interesse-lista">{C.interesse.map((id) => <span key={id} className="interesse-sel"><Escudo clube={time(id)} tamanho={34} /><span><strong>{time(id).nome}</strong><small>{ALCANCE[C.alcance(id)]}</small></span></span>)}<button className="btn" onClick={() => setAberta(true)}>{C.interesse.length ? 'Mudar' : 'Escolher seleções'}</button></div>
      {aberta && <Janela estreita aoFechar={() => setAberta(false)}>
        <h2>Escolha até {C.maxInteresse} seleções</h2>
        <input type="text" placeholder="Buscar seleção" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar seleção" />
        <ul className="interesse-escolha">{lista.slice(0, 60).map((id) => { const sim = C.interesse.includes(id); return <li key={id}><button aria-pressed={sim} disabled={!sim && C.interesse.length >= C.maxInteresse} onClick={() => { C.alternarInteresse(id); atualizar(); }}><Escudo clube={time(id)} tamanho={32} /><span><strong>{time(id).nome}</strong><small>{jogo.selecoes.posicao(id)}ª no ranking. {ALCANCE[C.alcance(id)]}</small></span><i aria-hidden="true">{sim ? '✓' : '+'}</i></button></li>; })}</ul>
        <div className="linha-acoes"><button className="btn primario" onClick={() => setAberta(false)}>Pronto</button></div>
      </Janela>}
    </section>
  );
}

export function GestorTela({ jogo, atualizar }: PropsTela) {
  const n = jogo.vivencia.nivel();
  const [retorno, setRetorno] = useState(''), [editando, setEditando] = useState<AparenciaTecnico | null>(null), [trocando, setTrocando] = useState(false), [lista, setLista] = useState(false), g = jogo.estado.gestor, cores = jogo.clubeDoGestor()?.cores ?? ['#1f4b8f', '#ffc23d'];
  return (
    <>
      {editando && <Janela aoFechar={() => setEditando(null)}><div className="et-janela"><div>{TECNICOS_REAIS.length > 0 && jogo.pacote.id === 'real' && <div className="segmento tr-modo" role="group" aria-label="Aparência"><button aria-pressed={!lista} onClick={() => setLista(false)}>Desenhar</button><button aria-pressed={lista} onClick={() => setLista(true)}>Usar um técnico real</button></div>}{lista ? <ListaDeTecnicos escolhido={TECNICOS_REAIS.find((t) => t.foto && t.foto === editando.foto)?.id ?? null} escolher={(t) => setEditando(t ? aparenciaDe(t, editando, jogo.estado.temporada) : { ...editando, foto: undefined })} /> : <EditorTecnico a={editando} mudar={setEditando} cores={cores} />}</div><Cracha a={editando} nome={g.nome} cores={cores} /></div><div className="linha-acoes"><button className="btn primario" onClick={() => { g.tecnico = editando; setEditando(null); atualizar(); }}>Salvar</button><button className="btn" onClick={() => setEditando(null)}>Cancelar</button></div></Janela>}
      <div className="cabecalho"><div className="voce-quem"><button title="Mudar aparência" onClick={() => setEditando(tecnicoDe(g))}><RetratoTecnico a={tecnicoDe(g)} cores={cores} tamanho={84} rosto /></button><h1 className="fica">{jogo.estado.gestor.nome} <Ajuda>Vitórias, desafios e conquistas dão experiência. Cada nível vale um ponto de talento.</Ajuda></h1></div><BarraNivel jogo={jogo} /></div>
      <section className="bloco">
        <div className="cabecalho" style={{ marginBottom: 10 }}><h2 style={{ margin: 0 }}>Características</h2><button className="btn" onClick={() => setTrocando(!trocando)}>{trocando ? 'Pronto' : g.tracos?.length ? 'Trocar' : 'Escolher'}</button></div>
        {trocando ? <EscolhaDeTracos tracos={g.tracos ?? []} mudar={(t) => { g.tracos = t; atualizar(); }} /> : <div className="tt-tem">{(g.tracos ?? []).map((id) => TRACOS.find((t) => t.id === id)).filter((t) => !!t).map((t) => <div key={t.id} title={t.frase}><strong>{t.nome}</strong><span className="tt-bom">{t.bom}</span><span className="tt-ruim">{t.ruim}</span></div>)}{!g.tracos?.length && <p className="mudo">Nenhuma ainda. Dá para ter até duas.</p>}</div>}
      </section>
      <section className="bloco" style={{ marginTop: 16 }}>
        <div className="cabecalho" style={{ marginBottom: 10 }}><h2 style={{ margin: 0 }}>Talentos</h2><span className={`selo ${n.pontos > 0 ? 'aberta' : ''}`}>{n.pontos > 0 ? `${n.pontos} ${n.pontos === 1 ? 'ponto' : 'pontos'} para usar` : 'Sem pontos agora'}</span></div>
        <div className="talentos">{TALENTOS.map((t) => { const v = jogo.estado.gestor.talentos?.[t.id] ?? 0; return (
          <div key={t.id} className={`talento ${v ? 'tem' : ''}`}><span className="talento-icone"><Icone nome={`t-${t.id}`} tamanho={26} /></span><strong>{t.nome}</strong><small>{t.texto}</small>
            <div className="talento-pe"><span className="pinos" aria-label={`Nível ${v} de ${t.max}`}>{Array.from({ length: t.max }, (_, i) => <i key={i} className={i < v ? 'cheio' : ''} />)}</span>
              <button className={`btn ${n.pontos > 0 && v < t.max ? 'primario' : ''}`} disabled={n.pontos < 1 || v >= t.max} onClick={() => { setRetorno(jogo.vivencia.melhorar(t.id).motivo); atualizar(); }}>{v >= t.max ? 'Completo' : 'Melhorar'}</button></div></div>); })}</div>
        {retorno && <p className="retorno pos">{retorno}</p>}
      </section>
      <div className="grade grade-2" style={{ marginTop: 16 }}><section className="bloco"><h2>Desafios do mês</h2><ListaDesafios jogo={jogo} atualizar={atualizar} /></section><section className="bloco"><h2>Quase lá</h2><ListaMarcos jogo={jogo} /></section></div>
      <SonhoDaCarreira jogo={jogo} atualizar={atualizar} />
      <InteresseSelecoes jogo={jogo} atualizar={atualizar} />
      <section className="bloco" style={{ marginTop: 16 }}><h2>Metas da temporada</h2><ListaMetas jogo={jogo} /></section>
    </>
  );
}
