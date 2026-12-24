/** Obras no estádio: ocupação recente, opções de ampliação e andamento. */
import { formatarData } from '../nucleo/tempo/datas';
import { dinheiro } from '../aplicacao/jogo';
import type { Jogo } from '../aplicacao/jogo';

const lugares = (n: number) => n.toLocaleString('pt-BR');

export function ObrasEstadio({ jogo, avisar }: { jogo: Jogo; avisar: (m: string) => void }) {
  const c = jogo.clubeDoGestor()!;
  const v = jogo.vidaDoClube;
  const oc = v.ocupacao(c);
  const hoje = jogo.estado.dia;

  return (
    <div className="bloco investir" style={{ marginTop: 16 }}>
      <h2>Estádio</h2>
      <p className="mudo" style={{ marginTop: 0 }}>
        {c.estadio.nome}: {lugares(c.estadio.capacidade)} lugares.{' '}
        {oc
          ? `Média de ${lugares(oc.publico)} torcedores nos últimos ${oc.jogos} jogos em casa (${Math.round(
              oc.taxa * 100,
            )}% de ocupação). `
          : 'Jogue em casa para medir a ocupação. '}
        {oc && !c.obra && (
          <strong className={oc.valeAPena ? 'pos' : ''}>
            {oc.valeAPena
              ? 'Casa cheia: ampliar deve trazer mais bilheteria.'
              : 'Ainda sobram lugares: ampliar agora não traz mais público.'}
          </strong>
        )}
      </p>
      {c.obra ? (
        <div className="nivel-estrutura">
          <div className="nivel-topo">
            <strong>{c.obra.nome}</strong>
            <span>
              +{lugares(c.obra.lugares)} lugares em {formatarData(c.obra.fim)}
            </span>
          </div>
          <div className="barra">
            <div
              style={{
                width: `${Math.min(100, ((hoje - c.obra.inicio) / (c.obra.fim - c.obra.inicio)) * 100)}%`,
              }}
            />
          </div>
        </div>
      ) : (
        <div className="obras">
          {v.opcoesDeObra(c).map((o) => (
            <div key={o.id} className="nivel-estrutura">
              <strong>{o.nome}</strong>
              <span className="mudo">
                +{lugares(o.novos)} lugares, {o.dias} dias de obra
              </span>
              <button
                className="btn"
                disabled={c.financas.saldo < o.custo}
                title={c.financas.saldo < o.custo ? 'O caixa não comporta essa obra' : undefined}
                onClick={() => avisar(v.construir(o.id).motivo)}
              >
                Construir ({dinheiro(o.custo)})
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
