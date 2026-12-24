import guiaJson from '../../dados/guia.json';
import type { Jogo } from '../aplicacao/jogo';

export const PASSOS_GUIA = guiaJson.passos as { secao: string; titulo: string; texto: string }[];

/** Cartão flutuante do guia para iniciantes. */
export function Guia({
  jogo,
  secao,
  irPara,
  atualizar,
}: {
  jogo: Jogo;
  secao: string;
  irPara: (s: string) => void;
  atualizar: () => void;
}) {
  const g = jogo.estado.gestor;
  if (g.tutorial === undefined || g.tutorial >= PASSOS_GUIA.length) return null;
  const passo = PASSOS_GUIA[g.tutorial];
  const ultimo = g.tutorial === PASSOS_GUIA.length - 1;

  const avancar = () => {
    g.tutorial = ultimo ? undefined : g.tutorial! + 1;
    if (!ultimo) irPara(PASSOS_GUIA[g.tutorial!].secao);
    atualizar();
  };

  return (
    <aside className="guia" role="dialog" aria-label="Guia para iniciantes">
      <div className="guia-topo">
        <span className="mudo">
          Guia · {g.tutorial + 1} de {PASSOS_GUIA.length}
        </span>
        <button
          className="link"
          onClick={() => {
            g.tutorial = undefined;
            atualizar();
          }}
        >
          Fechar guia
        </button>
      </div>
      <h3>{passo.titulo}</h3>
      <p>{passo.texto}</p>
      <div className="guia-pontos">
        {PASSOS_GUIA.map((_, i) => (
          <span key={i} className={i <= g.tutorial! ? 'feito' : ''} />
        ))}
      </div>
      <div className="linha-acoes">
        {secao !== passo.secao && (
          <button className="btn" onClick={() => irPara(passo.secao)}>
            Mostrar
          </button>
        )}
        <button className="btn primario" onClick={avancar}>
          {ultimo ? 'Começar a jogar' : 'Próximo'}
        </button>
      </div>
    </aside>
  );
}
