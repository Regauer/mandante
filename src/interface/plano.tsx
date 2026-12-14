/** Escolha do plano de desenvolvimento (foco do treino) de um jogador do clube do gestor. */
import type { Jogo } from '../aplicacao/jogo';
import { categoriasDa } from '../nucleo/entidades/categorias';
import { NOME_POSICAO, POSICOES, type FocoTreino, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { familiaridade } from '../nucleo/entidades/overall';

export function SeletorPlano({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  if (j.clubeId !== jogo.estado.gestor.clubeId) return null;
  const foco = j.plano?.foco ?? 'equilibrado';
  const mudar = (f: FocoTreino, posicao?: Posicao) => { jogo.definirPlano(j.id, { foco: f, ...(posicao ? { posicao } : {}) }); aoMudar(); };
  const outras = POSICOES.filter((p) => p !== j.posicao && p !== 'GOL' && j.posicao !== 'GOL');
  return (
    <div className="seletor-plano">
      <label>Plano de treino
        <select value={foco} onChange={(e) => { const f = e.target.value as FocoTreino; mudar(f, f === 'posicao' ? j.plano?.posicao ?? outras[0] : undefined); }}>
          <option value="equilibrado">Equilibrado (pela posição)</option>
          {categoriasDa(j.posicao).map((c) => <option key={c.id} value={c.id}>Foco em {c.nome.toLowerCase()}</option>)}
          {outras.length > 0 && <option value="posicao">Aprender nova posição</option>}
        </select>
      </label>
      {foco === 'posicao' && (
        <label>Posição
          <select value={j.plano?.posicao} onChange={(e) => mudar('posicao', e.target.value as Posicao)}>
            {outras.map((p) => <option key={p} value={p}>{NOME_POSICAO[p]} ({familiaridade(j, p)}% hoje)</option>)}
          </select>
        </label>
      )}
      <small className="mudo">{foco === 'equilibrado' ? 'Evolui o que a posição dele pede.' : foco === 'posicao' ? 'A familiaridade com a nova posição sobe a cada mês; a evolução geral fica um pouco menor.' : 'A categoria em foco evolui bem mais rápido; as outras, um pouco mais devagar.'}</small>
    </div>
  );
}
