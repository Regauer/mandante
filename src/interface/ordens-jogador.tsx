/** Ordens de um jogador: três assuntos, uma escolha em cada, com o que ganha, o que paga e se combina com ele. */
import type { Jogador, Ordem, Posicao } from '../nucleo/entidades/tipos';
import {
  combina,
  comoCombina,
  NOME_ASSUNTO,
  opcaoDe,
  opcoesPara,
  type Assunto,
} from '../nucleo/tatica/ordens';

export function OrdensJogador({
  j,
  pos,
  ordem,
  aoMudar,
  alvos,
}: {
  j: Jogador;
  pos: Posicao;
  ordem?: Ordem;
  aoMudar: (o: Ordem) => void;
  alvos?: { id: string; nome: string }[];
}) {
  return (
    <div className="ordens">
      {(['movimento', 'decisao', 'defesa'] as Assunto[]).map((a) => {
        const ops = opcoesPara(a, pos).filter((o) => o.id !== 'marcar' || alvos);
        const atual = opcaoDe(a, ordem);
        const c = comoCombina(combina(j, atual.id));
        if (!ops.length) return null;
        return (
          <div key={a} className="ordem">
            <label>
              {NOME_ASSUNTO[a]}
              <select
                value={atual.id}
                onChange={(e) =>
                  aoMudar({
                    [a]: e.target.value,
                    ...(e.target.value === 'marcar' && alvos
                      ? { marca: ordem?.marca ?? alvos[0]?.id }
                      : {}),
                  })
                }
              >
                {ops.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nome}
                  </option>
                ))}
              </select>
            </label>
            {atual.id === 'marcar' && alvos && (
              <label>
                Em quem
                <select
                  value={ordem?.marca ?? ''}
                  onChange={(e) => aoMudar({ defesa: 'marcar', marca: e.target.value })}
                >
                  {alvos.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nome}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {atual.ganha && (
              <p>
                <span className="pos">+ {atual.ganha}</span>
                <span className="neg">− {atual.paga}</span>
                {c && <span className={c.tom || 'mudo'}>{c.texto}</span>}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
