import type { Tatica } from '../nucleo/entidades/tipos';
import { medidoresDaTatica, TROCA_TATICA, type EscolhaTatica } from '../nucleo/tatica/efeitos';

/** Barras que mostram, na hora, o que a tática escolhida muda em relação ao time no equilíbrio. */
export function MedidorTatica({ tatica }: { tatica: Tatica }) {
  return (
    <div className="medidor-tatica" aria-live="polite">
      {medidoresDaTatica(tatica).map(({ nome, valor, bom }) => {
        const texto =
          Math.abs(valor) < 0.05
            ? 'normal'
            : `${Math.abs(valor) >= 0.6 ? 'muito ' : ''}${valor > 0 ? 'mais' : 'menos'}`;
        const cor = Math.abs(valor) < 0.05 ? 'neutro' : valor > 0 === bom ? 'bom' : 'ruim';
        return (
          <div key={nome} className={`medidor ${cor}`}>
            <span>{nome}</span>
            <i>
              <b
                style={
                  valor >= 0
                    ? { left: '50%', width: `${valor * 50}%` }
                    : { right: '50%', width: `${-valor * 50}%` }
                }
              />
            </i>
            <strong>{texto}</strong>
          </div>
        );
      })}
    </div>
  );
}

export function TrocaTatica({ escolha, valor }: { escolha: EscolhaTatica; valor: string }) {
  const t = TROCA_TATICA[escolha][valor];

  return (
    <p className="troca-tatica">
      {t ? (
        <>
          <span className="pos">+ {t.ganha}</span>
          <span className="neg">− {t.paga}</span>
        </>
      ) : (
        <span className="mudo">Sem ganho nem custo.</span>
      )}
    </p>
  );
}
