/** Treino individual: posição nova, característica nova e quem está treinando agora. */
import { Icone } from './icones';
import type { PlanoSemana } from '../nucleo/desenvolvimento/aprendizado';
import { BarraEnergia } from './barra-energia';
import { Ajuda } from './dicas';
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type Jogador } from '../nucleo/entidades/tipos';
import { faixaNota } from '../nucleo/entidades/categorias';
import { CARACTERISTICAS } from '../nucleo/entidades/caracteristicas';
import { CabecalhoCena } from './ambiente';
import { TabelaOrdenavel } from './componentes';
import { EmblemaEstilo } from './estilo-jogo';
import { FotoJogador } from './foto';
import type { PropsTela } from './telas';

const tempo = (dias: number) => (dias >= 21 ? `${Math.round(dias / 7)} semanas` : `${dias} dias`);
const PERTO = { perto: 'Parecida com a dele', media: 'Diferente da dele', longe: 'Muito diferente' };

/** Geral mês a mês: de onde ele saiu e onde está. */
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

function EmTreino({ jogo, j, aoMudar, comFoto = false, abrir }: { jogo: Jogo; j: Jogador; aoMudar: () => void; comFoto?: boolean; abrir?: () => void }) {
  const T = jogo.treino, a = j.aprendizado!, pct = Math.round(a.feito * 100);
  return (
    <article className="treino-curso">
      {comFoto ? <button className="treino-quem" onClick={abrir}><FotoJogador jogo={jogo} j={j} tamanho={54} /><span><strong>{j.apelido}</strong><small>{j.posicao}, {jogo.idade(j)} anos</small></span></button> : null}
      <div className="treino-andamento"><div><strong>{T.nome(a, j)}</strong><span className="mudo">{j.lesaoDias > 0 ? 'Parado até a lesão passar' : `Faltam ${tempo(T.faltam(j))}`}</span></div>
        <div className="barra larga" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Treino de ${T.nome(a)}`}><span style={{ width: `${pct}%` }} /></div></div>
      <b className="num">{pct}%</b><button className="btn" onClick={() => { T.parar(j.id); aoMudar(); }}>Interromper</button>
    </article>
  );
}

/** Aba Treino da ficha. */
export function TreinoJogador({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  const T = jogo.treino, [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null), [foco, setFoco] = useState('posicao'), R = T.reforco(j), agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); aoMudar(); };
  const posicoes = T.posicoes(j), caracteristicas = T.caracteristicas(j), domina = T.domina(j), naBase = T.naBase(j), ocupadas = naBase ? T.emCursoNaBase().length : T.emCurso().length, a = j.aprendizado;
  return (
    <div className="treino-ficha">
      {!naBase && <CurvaGeral jogo={jogo} j={j} />}
      {a && <EmTreino jogo={jogo} j={j} aoMudar={() => { setAviso(null); aoMudar(); }} />}
      {aviso && <p className={aviso.ok ? 'pos' : 'neg'} role="status">{aviso.motivo}</p>}
      {naBase ? <p className="mudo">{ocupadas} de {T.vagasDaBase()} vagas especiais da base em uso</p> : <><h3>Subir o geral <Ajuda>Quem é jovem, profissional e treina num CT bom sobe mais rápido. Jogar bem adianta alguns dias. Lesão para o treino.</Ajuda> <small className="mudo">{ocupadas} de {T.vagas()} vagas em uso</small></h3>
      {R.motivo ? <p className="mudo">{R.motivo}</p> : <div className="treino-reforco"><div className="chips" role="group" aria-label="O que treinar">{R.focos.map((f) => <button key={f.id} className={`chip${foco === f.id ? ' ativo' : ''}`} aria-pressed={foco === f.id} onClick={() => setFoco(f.id)}>{f.nome}</button>)}</div>
        <span className="treino-prazo" title={`Ainda cabem ${R.restam} nesta temporada`}>+1 em {tempo(R.dias)}</span><button className="btn primario" disabled={a?.foco === foco} onClick={() => agir(T.comecar(j.id, { foco }))}>{a?.foco === foco ? 'Treinando' : a ? 'Trocar' : 'Treinar'}</button></div>}</>}
      {domina.length > 0 && <><h3>Posições que ele já domina</h3><div className="treino-lista">{domina.map((p) => <div key={p} className="treino-opcao"><span className="sigla-pos">{p}</span><span><strong>{NOME_POSICAO[p]}</strong><small>Rende como {overall(j, p)} ali</small></span><button className="btn" onClick={() => agir(T.tornarPrincipal(j.id, p))}>Tornar principal</button></div>)}</div></>}
      {posicoes.length > 0 && <><h3>Aprender uma posição <Ajuda>Mais rápido para quem é jovem, já conhece a posição ou joga nela. Trocar recomeça o prazo, mas o que ele já aprendeu fica.</Ajuda></h3><div className="treino-lista">{posicoes.map((o) => (
        <div key={o.posicao} className="treino-opcao"><span className="sigla-pos">{o.posicao}</span><span><strong>{NOME_POSICAO[o.posicao]}</strong><small>{o.sabe >= 60 ? `Já jogou ali: conhece ${o.sabe}%` : PERTO[o.distancia]}</small></span>
          <span className="treino-ger" title="Geral nessa posição hoje e depois do treino"><i className={`nota ${faixaNota(o.hoje)}`}>{o.hoje}</i> → <i className={`nota ${faixaNota(o.depois)}`}>{o.depois}</i></span><span className="treino-prazo">{tempo(o.dias)}</span>
          <button className="btn primario" disabled={a?.posicao === o.posicao} onClick={() => agir(T.comecar(j.id, { posicao: o.posicao }))}>{a?.posicao === o.posicao ? 'Treinando' : a ? 'Trocar' : 'Treinar'}</button></div>))}</div></>}
      {j.posicao === 'GOL' && <p className="mudo">Goleiro não aprende posição de linha.</p>}
      <h3>Aprender uma característica</h3>
      {caracteristicas.length ? <div className="treino-lista">{caracteristicas.map((o) => (
        <div key={o.caracteristica} className="treino-opcao" title={CARACTERISTICAS[o.caracteristica].descricao}><EmblemaEstilo c={o.caracteristica} tamanho={44} /><span><strong>{CARACTERISTICAS[o.caracteristica].nome}</strong></span><span className="treino-prazo">{tempo(o.dias)}</span>
          <button className="btn primario" disabled={a?.caracteristica === o.caracteristica} onClick={() => agir(T.comecar(j.id, { caracteristica: o.caracteristica }))}>{a?.caracteristica === o.caracteristica ? 'Treinando' : a ? 'Trocar' : 'Treinar'}</button></div>))}</div>
        : <p className="mudo">{j.caracteristicas.length >= 4 ? 'Ele já tem quatro características, o máximo.' : 'Não há outra característica para a posição dele.'}</p>}
      
    </div>
  );
}

const PLANOS: { id: PlanoSemana; nome: string; icone: string; dica: string }[] = [
  { id: 'energia', nome: 'Mais energia', icone: 'treino', dica: 'Descansam mais rápido entre os jogos, mas perdem ritmo. Bom com jogo no meio da semana.' },
  { id: 'equilibrado', nome: 'Equilibrado', icone: 'tatica', dica: 'Recupera o normal, e quem joga mantém o ritmo.' },
  { id: 'ritmo', nome: 'Mais ritmo', icone: 'partidas', dica: 'Treino forte: todos ganham ritmo de jogo, mas a energia volta mais devagar. Bom na pré-temporada e em semana livre.' },
];
/** O CT: nível, vagas de treino e como abrir mais. */
function CentroDeTreinamento({ jogo, atualizar, emUso }: { jogo: Jogo; atualizar: () => void; emUso: number }) {
  const T = jogo.treino, c = jogo.clubeDoGestor()!, vagas = T.vagas(), prox = T.nivelDaProximaVaga(), vaga = T.custoDaVaga(), nivel = c.nivelTreino, custo = jogo.custoPontoEstrutura(nivel), caixa = c.financas.saldo, [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null);
  const agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); atualizar(); };
  return (
    <section className="bloco ct">
      <div className="ct-nivel"><h2>Centro de treinamento <Ajuda>Quanto maior o nível, mais rápido o elenco inteiro evolui e mais curto fica cada treino individual. Cada jogador em treino ocupa uma vaga. O dinheiro sai do caixa do clube, não da verba de contratações.</Ajuda></h2><p><strong>Nível {nivel}</strong> de 95</p><div className="barra larga"><span style={{ width: `${(nivel / 95) * 100}%` }} /></div></div>
      <div className="ct-vagas"><p><strong>{emUso} de {vagas}</strong> vagas em uso</p><span className="ct-pinos" aria-hidden="true">{Array.from({ length: vagas }, (_, i) => <i key={i} className={i < emUso ? 'cheio' : ''} />)}</span><small>{prox ? `O CT no nível ${prox} dá mais uma vaga` : 'O CT já deu todas as vagas dele'}</small></div>
      <div className="ct-acoes"><button className="btn primario" disabled={vaga === null || caixa < vaga} title={vaga === null ? 'Não cabem mais vagas' : caixa < vaga ? `O caixa tem ${dinheiro(caixa)}` : 'Mais um jogador treina ao mesmo tempo'} onClick={() => agir(T.abrirVaga())}>{vaga === null ? 'Todas as vagas abertas' : `Abrir mais uma vaga: ${dinheiro(vaga)}`}</button><button className="btn" disabled={nivel >= 95 || caixa < custo} title={caixa < custo ? `O caixa tem ${dinheiro(caixa)}` : 'Melhora o CT em um nível'} onClick={() => agir(jogo.investir('treino', custo))}>Subir um nível: {dinheiro(custo)}</button></div>
      {aviso && <p className={`retorno ${aviso.ok ? 'pos' : 'neg'}`} role="status">{aviso.motivo}</p>}
    </section>
  );
}
/** Meu time > Treino: as vagas do CT e o elenco para escolher. */
export function TreinoTela({ jogo, atualizar, abrirJogador }: PropsTela) {
  const media = (f: (x: Jogador) => number) => { const l = jogo.elenco(jogo.estado.gestor.clubeId!); return l.reduce((s, x) => s + f(x), 0) / Math.max(1, l.length); };
  const T = jogo.treino, clube = jogo.clubeDoGestor()!, curso = T.emCurso(), [quem, setQuem] = useState<string | null>(null), j = quem ? jogo.estado.jogadores[quem] : null;
  return (
    <>
      <CabecalhoCena lugar="treino" cores={clube.cores}><div><h1>Treino individual</h1></div></CabecalhoCena>
      <CentroDeTreinamento jogo={jogo} atualizar={atualizar} emUso={curso.length} />
      <section className="bloco plano-semana">
        <div className="ps-escolha"><h2>Plano da semana</h2><div className="ps-opcoes" role="group" aria-label="Plano da semana">{PLANOS.map((p) => <button key={p.id} aria-pressed={T.plano === p.id} title={p.dica} onClick={() => { T.mudarPlano(p.id); atualizar(); }}><Icone nome={p.icone} tamanho={24} /><strong>{p.nome}</strong></button>)}</div></div>
        <div className="ps-medias"><div><span>Energia do elenco</span><BarraEnergia v={media((x) => x.condicao)} rotulo="Média do elenco" /></div><div><span>Ritmo de jogo</span><BarraEnergia tipo="ritmo" v={media((x) => T.ritmo(x))} rotulo="Média do elenco" /></div></div>
      </section>
      <div className="grade treino-grade">
        <div className="bloco"><h2>{curso.length ? 'Treinando agora' : 'Quem vai treinar?'}</h2>
          {curso.map((x) => <EmTreino key={x.id} jogo={jogo} j={x} comFoto aoMudar={atualizar} abrir={() => setQuem(x.id)} />)}
          <TabelaOrdenavel linhas={jogo.elenco(clube.id)} chave={(x) => x.id} aoClicar={(x) => setQuem(x.id)} classeLinha={(x) => (x.id === quem ? 'destaque' : '')}
            colunas={[{ id: 'nome', rotulo: 'Jogador', valor: (x) => x.apelido, render: (x) => <span className="treino-nome"><FotoJogador jogo={jogo} j={x} tamanho={34} />{x.apelido}</span> }, { id: 'pos', rotulo: 'Pos.', valor: (x) => x.posicao }, { id: 'energia', rotulo: 'Energia', valor: (x) => x.condicao, render: (x) => <BarraEnergia v={x.condicao} /> }, { id: 'ritmo', rotulo: 'Ritmo', valor: (x) => T.ritmo(x), render: (x) => <BarraEnergia tipo="ritmo" v={T.ritmo(x)} /> }, { id: 'ger', rotulo: 'GER', valor: (x) => overall(x), num: true }, { id: 'ganho', rotulo: 'Temporada', titulo: 'Quanto o geral mudou desde o começo da temporada', valor: (x) => jogo.ganhoGeral(x).temporada, render: (x) => { const g = jogo.ganhoGeral(x).temporada; return <span className={g > 0 ? 'pos' : g < 0 ? 'neg' : 'mudo'}>{g > 0 ? `+${g}` : g < 0 ? `−${-g}` : '–'}</span>; }, num: true }, { id: 'treino', rotulo: 'Treino', valor: (x) => (x.aprendizado ? 1 : 0), render: (x) => (x.aprendizado ? <span className="pos" title={T.nome(x.aprendizado, x)}>{Math.round(x.aprendizado.feito * 100)}%</span> : null) }]} />
        </div>
        <div className="bloco treino-lado">{j ? <><div className="treino-cab"><FotoJogador jogo={jogo} j={j} tamanho={64} /><div><h2>{j.nome}</h2><span className="mudo">{NOME_POSICAO[j.posicao]}, GER {overall(j)}</span></div><button className="btn" onClick={() => abrirJogador(j)}>Ver ficha</button></div><TreinoJogador key={j.id} jogo={jogo} j={j} aoMudar={atualizar} /></> : <p className="vazio">Escolha um jogador da lista.</p>}</div>
      </div>
    </>
  );
}
