/** Treino individual: posição nova, característica nova e quem está treinando agora. */
import type { PlanoSemana } from '../nucleo/desenvolvimento/aprendizado';
import { BarraEnergia } from './barra-energia';
import { Ajuda } from './dicas';
import { useState, type ReactNode } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type Jogador } from '../nucleo/entidades/tipos';
import { faixaNota } from '../nucleo/entidades/categorias';
import { CARACTERISTICAS } from '../nucleo/entidades/caracteristicas';
import { EmblemaEstilo } from './estilo-jogo';
import { FotoJogador } from './foto';
import type { PropsTela } from './telas';

const tempo = (dias: number) => (dias >= 21 ? `${Math.round(dias / 7)} semanas` : dias === 1 ? '1 dia' : `${dias} dias`);
const PERTO = { perto: 'Parecida com a dele', media: 'Diferente da dele', longe: 'Muito diferente' };

/** Geral mês a mês: de onde ele saiu e onde está. */
/** Menos, quantidade e mais, para escolher tudo antes de pagar uma vez só. */
function Quantos({ rotulo, n, max, mudar, de, para }: { rotulo: string; n: number; max: number; mudar: (n: number) => void; de: number; para: number }) {
  return <div className="tr-quantos"><span>{rotulo}<small>{n ? `${de} → ${para}` : max > 0 ? `hoje ${de}` : `${de}, o máximo`}</small></span><span className="tr-conta"><button aria-label={`Menos: ${rotulo}`} disabled={n <= 0} onClick={() => mudar(n - 1)}>−</button><b>{n}</b><button aria-label={`Mais: ${rotulo}`} disabled={n >= max} onClick={() => mudar(n + 1)}>+</button></span></div>;
}
/** Sobe o CT e abre vagas no mesmo lugar: escolhe quantos, vê o preço e confirma com um clique. */
function MelhorarCT({ jogo, aoFazer }: { jogo: Jogo; aoFazer: (r: { ok: boolean; motivo: string }) => void }) {
  const T = jogo.treino, c = jogo.clubeDoGestor()!, [niveis, setNiveis] = useState(0), [vagas, setVagas] = useState(0), caixa = c.financas.saldo, gasto = T.custoDeVagas(vagas) + T.custoDeNiveis(niveis), prox = T.nivelDaProximaVaga();
  const cabeNivel = c.nivelTreino + niveis < 95 && gasto + jogo.custoPontoEstrutura(c.nivelTreino + niveis) <= caixa, cabeVaga = vagas < T.vagasQueCabem() && T.custoDeVagas(vagas + 1) + T.custoDeNiveis(niveis) <= caixa;
  return (
    <div className="tr-ct">
      <Quantos rotulo="Nível do CT" n={niveis} max={cabeNivel ? niveis + 1 : niveis} mudar={setNiveis} de={c.nivelTreino} para={c.nivelTreino + niveis} />
      <Quantos rotulo="Vagas de treino" n={vagas} max={cabeVaga ? vagas + 1 : vagas} mudar={setVagas} de={T.vagas()} para={T.vagas() + vagas} />
      <button className="btn primario" disabled={!gasto} onClick={() => { aoFazer(T.melhorar(niveis, vagas)); setNiveis(0); setVagas(0); }}>{gasto ? `Pagar ${dinheiro(gasto)}` : 'Escolha no + quanto subir'}</button>
      <small>{gasto ? `Sobram ${dinheiro(caixa - gasto)} no caixa.` : `O caixa tem ${dinheiro(caixa)}.`}{prox ? ` No nível ${prox}, o CT dá uma vaga de graça.` : ''}</small>
    </div>
  );
}

export function CurvaGeral({ jogo, j }: { jogo: Jogo; j: Jogador }) {
  const l = jogo.treino.curva(j), v = l.map((x) => x[1]), agora = v.at(-1)!, comeco = v[0], min = Math.floor(Math.min(...v)) - 1, max = Math.ceil(Math.max(...v)) + 1, L = 260, A = 64, x = (i: number) => (l.length < 2 ? L - 8 : 8 + (i / (l.length - 1)) * (L - 16)), y = (n: number) => A - 8 - ((n - min) / (max - min)) * (A - 16), ganho = Math.round((agora - comeco) * 10) / 10, falta = Math.round((agora - Math.floor(agora)) * 100), texto = (n: number) => n.toFixed(1).replace('.', ',');
  return (
    <div className="curva-geral" title={`Geral no começo do acompanhamento: ${texto(comeco)}. Hoje: ${texto(agora)}.`}>
      <b className={`nota ${faixaNota(Math.round(agora))}`}>{Math.round(agora)}</b>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Geral de ${texto(comeco)} para ${texto(agora)}`}><path d={l.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('')} />{l.map((p, i) => <circle key={i} cx={x(i)} cy={y(p[1])} r={i === l.length - 1 ? 4.5 : 2.5}><title>{texto(p[1])}</title></circle>)}</svg>
      <span className={ganho > 0 ? 'pos' : 'neg'}>{ganho ? `${ganho > 0 ? '+' : '−'}${texto(Math.abs(ganho))}` : ''}</span>
      <i className="curva-falta" title={`${falta}% do caminho até o próximo ponto`}><b style={{ width: `${falta}%` }} /></i>
    </div>
  );
}

function EmTreino({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  const T = jogo.treino, a = j.aprendizado!, pct = Math.round(a.feito * 100);
  return (
    <article className="treino-curso">
      <div className="treino-andamento"><div><strong>{T.nome(a, j)}</strong><span className="mudo">{j.lesaoDias > 0 ? 'Parado até a lesão passar' : `${T.faltam(j) === 1 ? 'Falta' : 'Faltam'} ${tempo(T.faltam(j))}`}</span></div>
        <div className="barra larga" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Treino de ${T.nome(a)}`}><span style={{ width: `${pct}%` }} /></div></div>
      <b className="num">{pct}%</b><button className="btn" onClick={() => { T.parar(j.id); aoMudar(); }}>Interromper</button>
    </article>
  );
}

/** Aba Treino da ficha. */
type OQue = 'geral' | 'posicao' | 'estilo';
export function TreinoJogador({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  const T = jogo.treino, naBase = T.naBase(j), a = j.aprendizado, R = T.reforco(j), posicoes = T.posicoes(j), estilos = T.caracteristicas(j), domina = T.domina(j);
  const [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null), [ver, setVer] = useState<OQue>(naBase ? 'posicao' : 'geral'), [marca, setMarca] = useState<string | null>(null);
  const agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); setMarca(null); aoMudar(); }, ocupadas = naBase ? T.emCursoNaBase().length : T.emCurso().length, vagas = naBase ? T.vagasDaBase() : T.vagas();
  const cartoes: { id: string; nome: string; topo: ReactNode; pe: string; dica: string; atual: boolean; ir: () => { ok: boolean; motivo: string }; botao: string }[] =
    ver === 'geral' ? (R.motivo ? [] : R.focos.map((f) => ({ id: f.id, nome: f.nome, topo: <b className="tj-mais">+1</b>, pe: tempo(R.dias), dica: R.noTeto ? 'Ele já está no máximo que se esperava: demora mais, e o teto sobe junto' : 'Ao terminar, começa o próximo sozinho', atual: a?.foco === f.id, ir: () => T.comecar(j.id, { foco: f.id }), botao: `Treinar: ${f.nome}` })))
      : ver === 'posicao' ? [...domina.map((p) => ({ id: p as string, nome: NOME_POSICAO[p], topo: <span className="tj-pos"><b>{p}</b><i className={`nota ${faixaNota(Math.round(overall(j, p)))}`}>{Math.round(overall(j, p))}</i></span>, pe: 'Já domina', dica: 'Já joga ali: pode virar a posição principal, na hora', atual: false, ir: () => T.tornarPrincipal(j.id, p), botao: `Tornar ${NOME_POSICAO[p]} a principal` })),
          ...posicoes.map((o) => ({ id: o.posicao as string, nome: NOME_POSICAO[o.posicao], topo: <span className="tj-pos"><b>{o.posicao}</b><i className={`nota ${faixaNota(o.depois)}`}>{o.depois}</i></span>, pe: tempo(o.dias), dica: `${o.sabe >= 60 ? `Já jogou ali: conhece ${o.sabe}%` : PERTO[o.distancia]}. Hoje rende ${o.hoje}, depois ${o.depois}`, atual: a?.posicao === o.posicao, ir: () => T.comecar(j.id, { posicao: o.posicao }), botao: `Aprender ${NOME_POSICAO[o.posicao]}` }))]
        : estilos.map((o) => ({ id: o.caracteristica as string, nome: CARACTERISTICAS[o.caracteristica].nome, topo: <EmblemaEstilo c={o.caracteristica} tamanho={38} />, pe: tempo(o.dias), dica: CARACTERISTICAS[o.caracteristica].descricao, atual: a?.caracteristica === o.caracteristica, ir: () => T.comecar(j.id, { caracteristica: o.caracteristica }), botao: `Aprender ${CARACTERISTICAS[o.caracteristica].nome}` }));
  const escolhido = cartoes.find((c) => c.id === marca && !c.atual) ?? null, troca = !!a && !(ver === 'posicao' && domina.some((p) => p === marca));
  const vazio = ver === 'geral' ? R.motivo : ver === 'posicao' ? (j.posicao === 'GOL' ? 'Goleiro não aprende posição de linha.' : 'Ele já joga em todas as posições possíveis.') : j.caracteristicas.length >= 4 ? 'Ele já tem quatro estilos, o máximo.' : 'Não há outro estilo para a posição dele.';
  return (
    <div className="tj">
      {!naBase && <CurvaGeral jogo={jogo} j={j} />}
      {a && <EmTreino jogo={jogo} j={j} aoMudar={() => { setAviso(null); aoMudar(); }} />}
      <div className="tj-abas" role="tablist" aria-label="O que treinar">{([...(naBase ? [] : [['geral', 'Geral']]), ['posicao', 'Posição'], ['estilo', 'Estilo']] as [OQue, string][]).map(([id, nome]) => <button key={id} role="tab" aria-selected={ver === id} onClick={() => { setVer(id); setMarca(null); setAviso(null); }}>{nome}</button>)}</div>
      {cartoes.length ? <div className={`tj-grade ${ver}`}>{cartoes.map((c) => <button key={c.id} className="tj-carta" title={c.dica} disabled={c.atual} aria-pressed={marca === c.id} onClick={() => setMarca(marca === c.id ? null : c.id)}>{c.topo}<strong>{c.nome}</strong><small>{c.atual ? 'Treinando' : c.pe}</small></button>)}</div> : <p className="mudo">{vazio}</p>}
      <footer className="tj-pe">
        {aviso ? <p className={aviso.ok ? 'pos' : 'neg'} role="status">{aviso.motivo}</p> : escolhido ? <p>{escolhido.dica}</p> : <p className="mudo">{cartoes.length ? 'Escolha um acima.' : ''} {ocupadas} de {vagas} vagas em uso{ver === 'geral' && !naBase && !R.motivo ? `. O treino leva ele até ${T.limite(j)}` : ''}</p>}
        {escolhido && <button className="btn primario" onClick={() => agir(escolhido.ir())}>{troca ? `Trocar para ${escolhido.nome}` : escolhido.botao}</button>}
      </footer>
    </div>
  );
}

const PLANOS: { id: PlanoSemana; nome: string; dica: string }[] = [
  { id: 'energia', nome: 'Energia', dica: 'Descansam mais rápido entre os jogos, mas perdem ritmo. Bom com jogo no meio da semana.' },
  { id: 'equilibrado', nome: 'Equilíbrio', dica: 'Recupera o normal, e quem joga mantém o ritmo.' },
  { id: 'ritmo', nome: 'Ritmo', dica: 'Treino forte: todos ganham ritmo de jogo, mas a energia volta mais devagar. Bom na pré-temporada e em semana livre.' },
];
type Filtro = 'todos' | 'treinando' | 'jovens' | 'crescem';
/** Meu time > Treino: as vagas e a semana numa faixa, e o elenco com o botão de treinar na própria linha. */
export function TreinoTela({ jogo, atualizar, abrirJogador }: PropsTela) {
  const T = jogo.treino, clube = jogo.clubeDoGestor()!, curso = T.emCurso(), vagas = T.vagas(), livres = vagas - curso.length, uteis = T.vagasUteis(), elenco = jogo.elenco(clube.id), [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null), [quem, setQuem] = useState<string | null>(null), [filtro, setFiltro] = useState<Filtro>('todos'), [ct, setCt] = useState(false), [marcados, setMarcados] = useState<Set<string>>(new Set());
  const j = quem ? jogo.estado.jogadores[quem] : null, media = (g: (x: Jogador) => number) => elenco.reduce((t, x) => t + g(x), 0) / Math.max(1, elenco.length), agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); atualizar(); }, teto = (x: Jogador) => Math.max(overall(x), Math.round((x.potEstimado[0] + x.potEstimado[1]) / 2));
  const passa: Record<Filtro, (x: Jogador) => boolean> = { todos: () => true, treinando: (x) => !!x.aprendizado, jovens: (x) => jogo.idade(x) <= 23, crescem: (x) => !T.reforco(x).noTeto && !T.reforco(x).motivo };
  const l = elenco.filter(passa[filtro]).sort((p, q) => Number(!!q.aprendizado) - Number(!!p.aprendizado) || Number(!!T.reforco(p).motivo) - Number(!!T.reforco(q).motivo) || (p.aprendizado && q.aprendizado ? q.aprendizado.feito - p.aprendizado.feito : T.reforco(p).dias - T.reforco(q).dias)), nivel = clube.nivelTreino;
  const marcar = (id: string) => setMarcados((m) => { const n = new Set(m); if (!n.delete(id)) n.add(id); return n; }), doGrupo = l.filter((x) => marcados.has(x.id));
  const treinar = (ids: Jogador[]) => { let ok = 0, falha = ''; for (const x of ids) { const r = T.comecar(x.id, { foco: 'posicao' }); if (r.ok) ok++; else falha ||= r.motivo; } setMarcados(new Set()); agir({ ok: ok > 0, motivo: ok ? `${ok} ${ok === 1 ? 'treino começou' : 'treinos começaram'}. Quando um termina, o próximo começa sozinho.${falha && ok < ids.length ? ` ${ids.length - ok} ficaram de fora: ${falha.toLowerCase()}` : ''}` : falha }); };
  return (
    <div className="tr">
      <div className="tr-topo">
        <section><span>Vagas de treino</span><strong>{curso.length} de {vagas}</strong><span className="ct-pinos" aria-hidden="true">{Array.from({ length: vagas }, (_, i) => <i key={i} className={i < curso.length ? 'cheio' : ''} />)}</span><button className={`btn${uteis > 0 ? ' primario' : ''}`} disabled={uteis <= 0} title="A comissão escolhe quem mais ganha com o treino" onClick={() => agir(T.preencher())}>{uteis > 0 ? `Preencher ${uteis} ${uteis === 1 ? 'livre' : 'livres'}` : livres > 0 ? 'Ninguém para treinar' : 'Tudo ocupado'}</button></section>
        <section><span>Semana do elenco</span><div className="segmento" role="group" aria-label="Plano da semana">{PLANOS.map((p) => <button key={p.id} aria-pressed={T.plano === p.id} title={p.dica} onClick={() => { T.mudarPlano(p.id); atualizar(); }}>{p.nome}</button>)}</div><div className="tr-medias"><span>Energia <BarraEnergia v={media((x) => x.condicao)} rotulo="Média do elenco" /></span><span>Ritmo <BarraEnergia tipo="ritmo" v={media((x) => T.ritmo(x))} rotulo="Média do elenco" /></span></div></section>
        <section><span>Centro de treinamento <Ajuda>CT melhor: todos evoluem mais rápido. Cada treino individual usa uma vaga.</Ajuda></span><strong>Nível {nivel}</strong><div className="barra larga"><span style={{ width: `${(nivel / 95) * 100}%` }} /></div><button className="btn" aria-expanded={ct} onClick={() => setCt(!ct)}>Melhorar {ct ? '▴' : '▾'}</button>
          {ct && <MelhorarCT jogo={jogo} aoFazer={agir} />}</section>
      </div>
      {aviso && <p className={`tr-aviso ${aviso.ok ? 'pos' : 'neg'}`} role="status">{aviso.motivo}</p>}
      <div className={`tr-corpo${j ? ' com-ficha' : ''}`}>
        <section className="tr-lista">
          <div className="chips">{([['todos', 'Todos'], ['treinando', `Treinando ${curso.length}`], ['jovens', 'Até 23 anos'], ['crescem', 'Ainda crescem']] as [Filtro, string][]).map(([id, r]) => <button key={id} className={`chip${filtro === id ? ' ativo' : ''}`} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{r}</button>)}</div>
          <ul>{l.map((x) => { const R = T.reforco(x), c = x.aprendizado, o = overall(x), t = teto(x), g = jogo.ganhoGeral(x).temporada, pct = c ? Math.round(c.feito * 100) : 0; return (
            <li key={x.id} data-jogador={x.id} className={`${c ? 'treina' : ''}${quem === x.id ? ' aberto' : ''}`}>
              <input type="checkbox" aria-label={`Marcar ${x.apelido}`} checked={marcados.has(x.id)} onChange={() => marcar(x.id)} />
              <button className="tr-quem" onClick={() => setQuem(quem === x.id ? null : x.id)}><FotoJogador jogo={jogo} j={x} tamanho={44} /><span><strong>{x.apelido}</strong><small>{x.posicao}, {jogo.idade(x)} anos</small></span></button>
              <span className="tr-ger"><b className={`nota ${faixaNota(o)}`}>{o}</b>{R.motivo ? <small> no limite dele</small> : t > o ? <small title="Até onde a comissão acha que ele chega"> pode chegar a {t}</small> : <small> no auge</small>}{g !== 0 && <em className={g > 0 ? 'pos' : 'neg'} title="Nesta temporada">{g > 0 ? '+' : '−'}{Math.abs(g)}</em>}</span>
              {c ? <span className="tr-anda"><span><b>{T.nome(c, x)}</b><small>{x.lesaoDias > 0 ? 'parado pela lesão' : `faltam ${tempo(T.faltam(x))}`}</small></span><i><b style={{ width: `${pct}%` }} /></i></span> : <span className="tr-anda mudo">{R.motivo ? R.motivo : `+1 em ${tempo(R.dias)}`}</span>}
              {c ? <button className="btn" title="Interromper o treino" onClick={() => { T.parar(x.id); agir({ ok: true, motivo: `${x.apelido} parou de treinar.` }); }}>Parar</button> : <button className="btn" disabled={!!R.motivo || livres <= 0} title={livres <= 0 ? 'Sem vaga livre' : 'Treino completo: sobe o que mais conta na posição dele'} onClick={() => treinar([x])}>Treinar</button>}
            </li>); })}</ul>
          {doGrupo.length > 0 && <footer className="barra-lote"><strong>{doGrupo.length} {doGrupo.length === 1 ? 'marcado' : 'marcados'}</strong><span className="espaco" /><button className="btn" onClick={() => setMarcados(new Set())}>Limpar</button><button className="btn" disabled={!doGrupo.some((x) => x.aprendizado)} onClick={() => { doGrupo.forEach((x) => T.parar(x.id)); setMarcados(new Set()); agir({ ok: true, motivo: 'Treinos interrompidos.' }); }}>Parar</button><button className="btn primario" disabled={livres <= 0 || !doGrupo.some((x) => !x.aprendizado)} onClick={() => treinar(doGrupo.filter((x) => !x.aprendizado).slice(0, livres))}>Treinar{doGrupo.filter((x) => !x.aprendizado).length > livres ? ` ${livres} (é o que cabe)` : ''}</button></footer>}
        </section>
        {j && <aside className="tr-ficha"><div className="treino-cab"><FotoJogador jogo={jogo} j={j} tamanho={64} /><div><h2>{j.apelido}</h2><span className="mudo">{NOME_POSICAO[j.posicao]}</span></div><button className="btn" onClick={() => abrirJogador(j)}>Ficha</button><button className="pj-fechar" onClick={() => setQuem(null)} aria-label="Fechar">✕</button></div><TreinoJogador key={j.id} jogo={jogo} j={j} aoMudar={atualizar} /></aside>}
      </div>
    </div>
  );
}
