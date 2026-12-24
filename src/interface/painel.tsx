/** Painel central do clube (estilo modo carreira): próximo jogo em destaque, diretoria, tabela, forma, dinheiro, destaques e alertas. */
import { resumoCondicoes } from '../aplicacao/condicoes';
import { dinheiro } from '../aplicacao/jogo';
import { rotuloConfianca } from '../nucleo/administracao/diretoria';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Partida } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarData, formatarDataCurta } from '../nucleo/tempo/datas';
import { useState } from 'react';
import { Escudo, Forma, Segmentado } from './componentes';
import { FundoEstadio } from './ambiente';
import { LogoCompeticao } from './logo-competicao';
import { Trofeu, valeTaca } from './trofeu';
import { Valor } from './movimento';
import { FotoJogador } from './foto';
import { notaMedia } from './cartao-jogador';
import type { PropsTela } from './telas';
import { BarraNivel, ListaDesafios, ListaMarcos, ListaMetas } from './gestor';

function resultado(p: Partida, clubeId: string): 'V' | 'E' | 'D' {
  const [a, b] = p.mandanteId === clubeId ? p.placar! : [p.placar![1], p.placar![0]];
  return a > b ? 'V' : a < b ? 'D' : 'E';
}

export function PainelCarreira({ jogo, abrirPartida, abrirJogador, irPara }: PropsTela) {
  const [objetivos, setObjetivos] = useState<'mes' | 'temporada'>('mes');
  const e = jogo.estado;
  const clube = jogo.clubeDoGestor()!;
  const g = e.gestor;
  const comp = jogo.competicaoDoClube(clube.id);
  const tabela = jogo.tabela(comp.id);
  const pos = tabela.findIndex((l) => l.clubeId === clube.id) + 1;
  const prox = jogo.proximaPartida(clube.id);
  const jogadas = jogo.partidasDoClube(clube.id).filter((p) => p.jogada);

  const ultimas = jogadas.slice(-5);
  const proximas = jogo
    .partidasDoClube(clube.id)
    .filter((p) => !p.jogada && p.dia >= e.dia)
    .sort((a, b) => a.dia - b.dia)
    .slice(0, 5);
  const elenco = jogo.elenco(clube.id);
  const folha = folhaSalarial(elenco);

  // trecho da tabela em volta da posição do clube
  const ini = Math.max(0, Math.min(tabela.length - 5, pos - 3));
  const trecho = tabela.slice(ini, ini + 5);

  // destaques do elenco
  const comJogos = elenco.filter((j) => j.temporada.jogos > 0);
  const destaques: { rotulo: string; j: Jogador; valor: string }[] = [];
  const art = [...comJogos].sort((a, b) => b.temporada.gols - a.temporada.gols)[0];

  if (art?.temporada.gols) {
    destaques.push({ rotulo: 'Artilheiro', j: art, valor: `${art.temporada.gols} gols` });
  }
  const gar = [...comJogos].sort((a, b) => b.temporada.assistencias - a.temporada.assistencias)[0];

  if (gar?.temporada.assistencias && gar.id !== art?.id) {
    destaques.push({ rotulo: 'Garçom', j: gar, valor: `${gar.temporada.assistencias} assist.` });
  }

  const melhor = comJogos
    .filter((j) => j.temporada.jogos >= 3)
    .sort((a, b) => (notaMedia(b) ?? 0) - (notaMedia(a) ?? 0))[0];

  if (melhor && !destaques.some((d) => d.j.id === melhor.id)) {
    destaques.push({
      rotulo: 'Melhor nota',
      j: melhor,
      valor: (notaMedia(melhor) ?? 0).toFixed(2),
    });
  }
  const emAlta = [...elenco]
    .map((j) => ({ j, d: jogo.ganhoGeral(j).temporada }))
    .sort((a, b) => b.d - a.d)[0];

  if (emAlta && emAlta.d > 0 && !destaques.some((d) => d.j.id === emAlta.j.id)) {
    destaques.push({ rotulo: 'Em evolução', j: emAlta.j, valor: `+${emAlta.d} de geral` });
  }

  if (destaques.length === 0) {
    for (const j of [...elenco].sort((a, b) => overall(b) - overall(a)).slice(0, 3)) {
      destaques.push({ rotulo: '', j, valor: '' });
    }
  }

  // alertas
  const alertas: { texto: string; tom: 'neg' | 'aviso'; acao?: () => void }[] = [];
  const jan = jogo.mercado.janelaAtual();

  if (jan && jan.fim - e.dia <= 5) {
    alertas.push({
      texto:
        jan.fim - e.dia <= 1
          ? 'Último dia da janela: os clubes estão aceitando menos.'
          : `A janela fecha em ${jan.fim - e.dia} dias.`,
      tom: 'aviso',
      acao: () => irPara?.('mercado'),
    });
  }

  if (jogo.vivencia.nivel().pontos > 0) {
    alertas.push({
      texto: `Você tem ${jogo.vivencia.nivel().pontos} ponto(s) de talento para usar`,
      tom: 'aviso',
      acao: () => irPara?.('gestor'),
    });
  }
  const lesionados = elenco.filter((j) => j.lesaoDias > 0);

  if (lesionados.length) {
    alertas.push({
      texto: `${lesionados.length} lesionado(s): ${lesionados
        .map((j) => `${j.apelido} (${j.lesaoDias}d)`)
        .join(', ')}`,
      tom: 'neg',
    });
  }
  const cansados = jogo.emRiscoDeDesgaste(clube.id);

  if (cansados.length) {
    alertas.push({
      texto: `Risco de lesão por desgaste: ${cansados
        .map((j) => `${j.apelido} ${Math.round(j.condicao)}%`)
        .join(', ')}. Vale poupar.`,
      tom: 'aviso',
      acao: () => irPara?.('tatica'),
    });
  }
  const suspensos = elenco.filter((j) => j.suspensoJogos > 0);

  if (suspensos.length) {
    alertas.push({
      texto: `Suspenso(s): ${suspensos.map((j) => j.apelido).join(', ')}`,
      tom: 'aviso',
    });
  }
  const vencendo = elenco.filter((j) => j.contrato && j.contrato.fim <= e.temporada);

  if (vencendo.length) {
    alertas.push({
      texto: `${vencendo.length} contrato(s) terminam nesta temporada`,
      tom: 'aviso',
      acao: () => irPara?.('elenco'),
    });
  }

  if (clube.financas.saldo < 0) {
    alertas.push({
      texto: `Caixa no vermelho: ${dinheiro(clube.financas.saldo)}`,
      tom: 'neg',
      acao: () => irPara?.('financas'),
    });
  }

  if (folha > clube.financas.limiteFolha) {
    alertas.push({
      texto: `Folha acima do limite da diretoria (${dinheiro(folha)} de ${dinheiro(clube.financas.limiteFolha)})`,
      tom: 'neg',
      acao: () => irPara?.('financas'),
    });
  }

  if (elenco.length < 20) {
    alertas.push({
      texto: `Elenco curto: ${elenco.length} jogadores`,
      tom: 'aviso',
      acao: () => irPara?.('mercado'),
    });
  }

  if (jogo.base().length) {
    alertas.push({
      texto: `${jogo.base().length} garoto(s) nas categorias de base esperando avaliação`,
      tom: 'aviso',
      acao: () => irPara?.('base'),
    });
  }

  const adv = prox
    ? jogo.clube(prox.mandanteId === clube.id ? prox.visitanteId : prox.mandanteId)
    : null;

  const formaDe = (id: string) =>
    jogo
      .partidasDoClube(id)
      .filter((p) => p.jogada)
      .slice(-5)
      .map((p) => resultado(p, id));
  const dias = prox ? prox.dia - e.dia : 0;

  const posDe = (id: string) => {
    const aqui = prox && jogo.estado.competicoes[prox.competicaoId];
    const c =
      aqui && aqui.clubes.includes(id) && jogo.tabela(aqui.id).some((l) => l.jogos)
        ? aqui
        : jogo.competicaoDoClube(id);
    return `${jogo.tabela(c.id).findIndex((l) => l.clubeId === id) + 1}º ${c.nomeCurto}`;
  };

  return (
    <div className="painel-carreira">
      <section className="pc-hero">
        {prox && <FundoEstadio jogo={jogo} clube={jogo.clube(prox.mandanteId)} />}
        {prox && adv ? (
          <>
            <div className="pc-hero-topo">
              <span className="selo-comp">
                <LogoCompeticao jogo={jogo} id={prox.competicaoId} tamanho={20} />{' '}
                {jogo.copas.nome(prox.competicaoId)}
                {prox.fase ? ` · ${prox.fase}` : ` · rodada ${prox.rodada}`}
              </span>
              {jogo.vidaDoClube.classico(prox) && (
                <span
                  className="selo-classico"
                  title="Estádio mais cheio e mais peso na moral e na diretoria"
                >
                  Clássico
                </span>
              )}
              <span className="mudo">
                {dias === 0 ? 'Hoje' : dias === 1 ? 'Amanhã' : `Em ${dias} dias`} ·{' '}
                {formatarData(prox.dia)}
              </span>
            </div>
            <div className="pc-confronto">
              {[jogo.clube(prox.mandanteId), jogo.clube(prox.visitanteId)].map((c, i) => (
                <div key={c.id} className={`pc-time ${i === 1 ? 'dir' : ''}`}>
                  <Escudo clube={c} tamanho={86} />
                  <strong>{c.nomeCurto}</strong>
                  <span className="mudo">{posDe(c.id)}</span>
                  <Forma ultimos={formaDe(c.id)} />
                </div>
              ))}
              <div className="pc-x">
                {valeTaca(prox) ? (
                  <Trofeu jogo={jogo} id={prox.competicaoId} tamanho={128} classe="brilha" />
                ) : (
                  'x'
                )}
              </div>
            </div>
            <div className="pc-hero-rodape">
              <span className="mudo">
                {jogo.clube(prox.mandanteId).estadio.nome} ·{' '}
                {prox.mandanteId === clube.id ? 'em casa' : 'fora de casa'}
              </span>
              {(() => {
                const c = prox.dia - jogo.estado.dia <= 5 ? jogo.condicoesDe(prox) : undefined;
                return c ? <span>Previsão: {resumoCondicoes(c).toLowerCase()}</span> : null;
              })()}
              <button className="btn" onClick={() => irPara?.('tatica')}>
                Ajustar tática
              </button>
            </div>
          </>
        ) : (
          <p className="mudo">Temporada encerrada. A próxima começa em janeiro.</p>
        )}
      </section>
      <section className="pc-bloco pc-diretoria clicavel" onClick={() => irPara?.('diretoria')}>
        <h3>Diretoria</h3>
        <strong className={g.confianca < 30 ? 'neg' : g.confianca >= 60 ? 'pos' : ''}>
          {rotuloConfianca(g.confianca)}
        </strong>
        <div className="barra">
          <span
            style={{
              width: `${g.confianca}%`,
              background: g.confianca < 30 ? 'var(--cartao)' : undefined,
            }}
          />
        </div>
        <p>{g.objetivo?.texto}</p>
        <p className="mudo">
          Hoje: {pos}º de {tabela.length} na {comp.nomeCurto}
        </p>
      </section>
      <section className="pc-bloco pc-desafios">
        <div className="pc-titulo">
          <h3>Objetivos</h3>
          <Segmentado
            opcoes={[
              { v: 'mes', rotulo: 'Do mês' },
              { v: 'temporada', rotulo: 'Da temporada' },
            ]}
            valor={objetivos}
            aoMudar={setObjetivos}
          />
        </div>
        <div key={objetivos} className="pc-objetivos">
          {objetivos === 'mes' ? (
            <ListaDesafios jogo={jogo} />
          ) : (
            <ListaMetas jogo={jogo} compacta />
          )}
        </div>
      </section>
      <section className="pc-bloco pc-marcos">
        <BarraNivel jogo={jogo} />
        <h3>Quase lá</h3>
        <ListaMarcos jogo={jogo} />
      </section>
      <section className="pc-bloco pc-tabela">
        <h3>{comp.nomeCurto}</h3>
        <table>
          <tbody>
            {trecho.map((l) => (
              <tr key={l.clubeId} className={l.clubeId === clube.id ? 'destaque' : ''}>
                <td className="n">{tabela.indexOf(l) + 1}</td>
                <td>
                  <Escudo clube={jogo.clube(l.clubeId)} tamanho={18} />{' '}
                  {jogo.clube(l.clubeId).nomeCurto}
                </td>
                <td className="n mudo">{l.jogos}J</td>
                <td className="n">
                  <b>{l.pontos}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn mini" onClick={() => irPara?.('tabela')}>
          Ver classificação
        </button>
      </section>
      <section className="pc-bloco pc-forma">
        <h3>Próximos jogos</h3>
        <div className="pc-proximos">
          {proximas.map((p) => {
            const casa = p.mandanteId === clube.id;
            const o = jogo.clube(casa ? p.visitanteId : p.mandanteId);
            return (
              <button
                key={p.id}
                onClick={() => irPara?.('partidas')}
                title={`${jogo.copas.nome(p.competicaoId)}, ${p.fase ?? `rodada ${p.rodada}`}, ${
                  casa ? 'em casa' : 'fora de casa'
                }`}
              >
                <small>{formatarDataCurta(p.dia)}</small>
                <Escudo clube={o} tamanho={34} />
                <b>{o.nomeCurto}</b>
                <small>{casa ? 'casa' : 'fora'}</small>
              </button>
            );
          })}
          {!proximas.length && <p className="mudo">Nenhum jogo marcado.</p>}
        </div>
        {ultimas.length > 0 && <h3>Últimos jogos</h3>}
        {ultimas.length > 0 && (
          <div className="pc-resultados">
            {[...ultimas].reverse().map((p) => {
              const r = resultado(p, clube.id);
              const o = jogo.clube(p.mandanteId === clube.id ? p.visitanteId : p.mandanteId);
              return (
                <button
                  key={p.id}
                  className={`pc-res ${r}`}
                  onClick={() => abrirPartida(p)}
                  title={`${jogo.copas.nome(p.competicaoId)} · ${formatarDataCurta(p.dia)}`}
                >
                  <Escudo clube={o} tamanho={26} />
                  <b>
                    {p.placar![0]}–{p.placar![1]}
                  </b>
                  <small>{p.mandanteId === clube.id ? 'casa' : 'fora'}</small>
                </button>
              );
            })}
          </div>
        )}
      </section>
      <section className="pc-bloco pc-dinheiro clicavel" onClick={() => irPara?.('financas')}>
        <h3>Dinheiro</h3>
        <div>
          <span className="rotulo">Caixa</span>
          <b className={clube.financas.saldo < 0 ? 'neg' : ''}>
            <Valor n={clube.financas.saldo} formato={dinheiro} />
          </b>
        </div>
        <div>
          <span className="rotulo">Verba para contratar</span>
          <b>
            <Valor n={jogo.verbaRestante()} formato={dinheiro} />
          </b>
        </div>
        <div>
          <span className="rotulo">Folha</span>
          <b className={folha > clube.financas.limiteFolha ? 'neg' : ''}>
            <Valor n={folha} formato={dinheiro} />
          </b>
          <small className="mudo">/ {dinheiro(clube.financas.limiteFolha)}</small>
        </div>
      </section>
      <section className="pc-bloco pc-destaques">
        <h3>Destaques do elenco</h3>
        <div className="pc-destaques-lista">
          {destaques.slice(0, 4).map((d) => (
            <button
              key={d.rotulo + d.j.id}
              className="pc-destaque"
              onClick={() => abrirJogador(d.j)}
            >
              <FotoJogador jogo={jogo} j={d.j} tamanho={56} />
              <span>
                <small className="mudo">{d.rotulo}</small>
                <strong>{d.j.apelido}</strong>
                <span>{d.valor}</span>
              </span>
              <span className={`nota ${faixaNota(Math.round(overall(d.j)))}`}>
                {Math.round(overall(d.j))}
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="pc-bloco pc-alertas">
        <h3>Atenção</h3>
        {alertas.length === 0 ? (
          <p className="mudo">Tudo em ordem no clube.</p>
        ) : (
          alertas.map((a, i) => (
            <div
              key={i}
              className={`pc-alerta ${a.tom}${a.acao ? ' clicavel' : ''}`}
              onClick={a.acao}
            >
              {a.texto}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
