/** Escolha do capitão e dos cobradores entre os titulares. */
import type { Jogador, Tatica } from '../nucleo/entidades/tipos';
import {
  capitaoNatural,
  forcaDoCapitao,
  notaBolaParada,
  type BolaParada,
} from '../nucleo/tatica/especialistas';

const COBRANCAS: [BolaParada, string][] = [
  ['penalti', 'Pênaltis'],
  ['falta', 'Faltas diretas'],
  ['escanteio', 'Escanteios e cruzamentos'],
];

export function Especialistas({
  titulares,
  tatica,
  mudar,
}: {
  titulares: { jogador: Jogador }[];
  tatica: Tatica;
  mudar: (p: Partial<Tatica>) => void;
}) {
  const linha = titulares.map((t) => t.jogador);
  const daLinha = linha.filter((j) => j.posicao !== 'GOL');
  const natural = capitaoNatural(titulares)?.jogador;
  const capitao = linha.find((j) => j.id === tatica.capitao) ?? natural;

  return (
    <div className="especialistas">
      <div className="campo">
        <label htmlFor="esp-cap">Capitão</label>
        <select
          id="esp-cap"
          value={linha.some((j) => j.id === tatica.capitao) ? tatica.capitao! : ''}
          onChange={(e) => mudar({ capitao: e.target.value || null })}
        >
          <option value="">Automático{natural ? `: ${natural.apelido}` : ''}</option>
          {[...linha]
            .sort((a, b) => b.atr.lideranca - a.atr.lideranca)
            .map((j) => (
              <option key={j.id} value={j.id}>
                {j.apelido} (liderança {Math.round(j.atr.lideranca / 5)})
              </option>
            ))}
        </select>
      </div>
      {COBRANCAS.map(([f, rotulo]) => {
        const l = [...daLinha].sort((a, b) => notaBolaParada(b, f) - notaBolaParada(a, f));
        const escolhido = tatica.cobradores?.[f];
        return (
          <div key={f} className="campo">
            <label htmlFor={`esp-${f}`}>{rotulo}</label>
            <select
              id={`esp-${f}`}
              value={l.some((j) => j.id === escolhido) ? escolhido : ''}
              onChange={(e) =>
                mudar({
                  cobradores: { ...tatica.cobradores, [f]: e.target.value || undefined },
                })
              }
            >
              <option value="">Automático{l[0] ? `: ${l[0].apelido}` : ''}</option>
              {l.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.apelido} ({Math.round(notaBolaParada(j, f) / 5)} de 20)
                </option>
              ))}
            </select>
          </div>
        );
      })}
      {capitao && (
        <p className="mudo">
          {forcaDoCapitao(capitao) >= 0.6
            ? `${capitao.apelido} é líder de verdade e puxa o time em campo.`
            : forcaDoCapitao(capitao) > 0
              ? `${capitao.apelido} ajuda um pouco o time com a braçadeira.`
              : `${capitao.apelido} tem pouca liderança: a braçadeira não muda o time.`}
        </p>
      )}
    </div>
  );
}
