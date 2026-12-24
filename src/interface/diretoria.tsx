/** Diretoria: confiança, metas da temporada, pedidos em aberto e saúde financeira. */
import { CabecalhoCena } from './ambiente';
import { dinheiro } from '../aplicacao/jogo';
import { rotuloConfianca } from '../nucleo/administracao/diretoria';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { NomeClube, Segmentado } from './componentes';
import { ListaMetas } from './gestor';
import type { PropsTela } from './telas';

function Meta({
  titulo,
  estado,
  texto,
  progresso,
  tom,
  dica,
}: {
  dica?: string;
  titulo: string;
  estado: string;
  texto: string;
  progresso: number;
  tom: 'pos' | 'neg' | 'neutro';
}) {
  return (
    <div className={`meta ${tom}`} title={dica}>
      <div className="meta-topo">
        <strong>{titulo}</strong>
        <span className={`selo-meta ${tom}`}>{estado}</span>
      </div>
      <p className="mudo">{texto}</p>
      <div className="barra">
        <span style={{ width: `${Math.max(3, Math.min(100, progresso))}%` }} />
      </div>
    </div>
  );
}

export function DiretoriaTela({ jogo, atualizar }: PropsTela) {
  const e = jogo.estado;
  const g = e.gestor;
  const clube = jogo.clubeDoGestor()!;
  const folha = folhaSalarial(jogo.elenco(clube.id));
  const pedidos = (e.pedidos ?? []).filter((p) => p.status === 'aberto');
  const feitos = (e.pedidos ?? [])
    .filter((p) => p.status === 'cumprido' && e.dia - p.criado < 120)
    .slice(-3);
  const orc = jogo.orcamento();

  return (
    <>
      <CabecalhoCena lugar="diretoria" cores={clube.cores}>
        <div>
          <h1>Diretoria</h1>
        </div>
      </CabecalhoCena>
      <div className="diretoria-topo">
        <div className="confianca-grande">
          <span className="rotulo">Confiança da diretoria</span>
          <strong className={g.confianca < 30 ? 'neg' : g.confianca >= 60 ? 'pos' : ''}>
            {rotuloConfianca(g.confianca)}
          </strong>
          <div className="barra larga">
            <span
              style={{
                width: `${g.confianca}%`,
                background: g.confianca < 30 ? 'var(--cartao)' : undefined,
              }}
            />
          </div>
          <small className="mudo">
            {g.confianca < 30
              ? 'Risco de demissão: resultados são urgentes.'
              : g.confianca < 50
                ? 'A diretoria está atenta. Uma sequência ruim pesa.'
                : 'Ambiente tranquilo para trabalhar.'}
          </small>
        </div>
        <div className="diretoria-resumo">
          <div>
            <span className="rotulo">Reputação do gestor</span>
            <strong>{g.reputacao}</strong>
          </div>
          <div>
            <span className="rotulo">Verba restante</span>
            <strong>{dinheiro(jogo.verbaRestante())}</strong>
            <small className="mudo">de {dinheiro(orc.verba)}</small>
          </div>
          <div>
            <span className="rotulo">Folha</span>
            <strong className={folha > clube.financas.limiteFolha ? 'neg' : ''}>
              {dinheiro(folha)}
            </strong>
            <small className="mudo">limite {dinheiro(clube.financas.limiteFolha)}</small>
          </div>
        </div>
      </div>
      <h2
        title={
          jogo.diretoria.cobranca === 'cobra'
            ? 'O objetivo da liga é o que mais pesa: terminar longe dele tira até 20 pontos de confiança. Cair numa copa tira 2. As outras metas só dão prêmio.'
            : 'Sem cobrança: cumprir dá prêmio, falhar não tira nada.'
        }
      >
        Metas da temporada {e.temporada}
      </h2>
      <ListaMetas jogo={jogo} />
      <h2>Finanças</h2>
      <div className="grade-metas">
        <Meta
          titulo="Finanças"
          estado={
            folha <= clube.financas.limiteFolha && clube.financas.saldo >= 0
              ? 'Em ordem'
              : 'Atenção'
          }
          tom={folha <= clube.financas.limiteFolha && clube.financas.saldo >= 0 ? 'pos' : 'neg'}
          texto={`Folha ${folha <= clube.financas.limiteFolha ? 'dentro' : 'acima'} do limite e caixa ${
            clube.financas.saldo >= 0 ? 'positivo' : 'no vermelho'
          } (${dinheiro(clube.financas.saldo)}).`}
          progresso={Math.min(100, (clube.financas.limiteFolha / Math.max(1, folha)) * 70)}
        />
      </div>
      <h2 title="Com cobrança, falhar num pedido obrigatório ou no objetivo da liga tira confiança. Em “Só bônus”, você só ganha.">
        Pedidos da diretoria
      </h2>
      <Segmentado
        opcoes={[
          { v: 'cobra', rotulo: 'Com cobrança' },
          { v: 'bonus', rotulo: 'Só bônus' },
          { v: 'desligado', rotulo: 'Sem pedidos' },
        ]}
        valor={jogo.diretoria.cobranca}
        aoMudar={(v) => {
          jogo.diretoria.mudarCobranca(v);
          atualizar();
        }}
      />
      {pedidos.length + feitos.length === 0 ? (
        <p className="vazio">Nenhum pedido em aberto.</p>
      ) : (
        <div className="grade-metas">
          {feitos.map((p) => (
            <Meta
              key={p.id}
              dica={p.texto}
              titulo={p.titulo}
              estado="✓ Cumprido"
              tom="pos"
              texto={`A confiança subiu ${p.recompensa}.`}
              progresso={100}
            />
          ))}
          {pedidos.map((p) => {
            const pr = jogo.diretoria.progresso(p);
            return (
              <Meta
                key={p.id}
                dica={p.texto}
                titulo={p.titulo}
                estado={pr.cumprido ? 'Cumprido' : `Prazo ${formatarDataCurta(p.prazo)}`}
                tom={pr.cumprido ? 'pos' : p.obrigatorio ? 'neg' : 'neutro'}
                texto={`${pr.texto}. Cumprir: +${p.recompensa} de confiança.${
                  p.obrigatorio ? ` Falhar: −${p.penalidade}.` : ''
                }`}
                progresso={pr.cumprido ? 100 : 40}
              />
            );
          })}
        </div>
      )}
      {g.historico.length > 0 && (
        <>
          <h2>Temporadas anteriores</h2>
          <table>
            <thead>
              <tr>
                <th>Temporada</th>
                <th>Clube</th>
                <th className="n">Posição</th>
                <th className="n">Meta</th>
                <th className="n">V-E-D</th>
              </tr>
            </thead>
            <tbody>
              {[...g.historico].reverse().map((h) => (
                <tr key={h.temporada + h.clubeId}>
                  <td>{h.temporada}</td>
                  <td>
                    <NomeClube clube={jogo.clube(h.clubeId)} tamanho={16} curto />
                  </td>
                  <td className={`n ${h.posicao <= h.objetivo ? 'pos' : 'neg'}`}>{h.posicao}º</td>
                  <td className="n mudo">até {h.objetivo}º</td>
                  <td className="n">
                    {h.vitorias}-{h.empates}-{h.derrotas}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
