/** Escolha do plano de desenvolvimento (foco do treino) de um jogador do clube do gestor. */
import type { Jogo } from '../aplicacao/jogo';
import { categoriasDa } from '../nucleo/entidades/categorias';
import type { FocoTreino, Jogador } from '../nucleo/entidades/tipos';

export function SeletorPlano({
  jogo,
  j,
  aoMudar,
}: {
  jogo: Jogo;
  j: Jogador;
  aoMudar: () => void;
}) {
  if (j.clubeId !== jogo.estado.gestor.clubeId) return null;
  const foco = j.plano?.foco === 'posicao' ? 'equilibrado' : (j.plano?.foco ?? 'equilibrado');

  const mudar = (f: FocoTreino) => {
    jogo.definirPlano(j.id, { foco: f });
    aoMudar();
  };

  return (
    <div
      className="seletor-plano"
      title={
        foco === 'equilibrado'
          ? 'Evolui o que a posição dele pede.'
          : 'A categoria em foco evolui bem mais rápido; as outras, um pouco mais devagar.'
      }
    >
      <label>
        Plano de treino
        <select
          value={foco}
          onChange={(e) => {
            const f = e.target.value as FocoTreino;
            mudar(f);
          }}
        >
          <option value="equilibrado">Equilibrado (pela posição)</option>
          {categoriasDa(j.posicao).map((c) => (
            <option key={c.id} value={c.id}>
              Foco em {c.nome.toLowerCase()}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
