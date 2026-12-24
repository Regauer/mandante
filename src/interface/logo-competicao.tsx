/** Logo de uma competição (liga, copa nacional, continental ou mundial). Sem imagem no pacote: selo desenhado. */
import type { Jogo } from '../aplicacao/jogo';
import { urlSelo } from './escudo-desenhado';

/** Chave do logo: grupos continentais usam o logo da copa; grupos da Série D, o da Série D. */
export function chaveLogo(jogo: Jogo, id: string): string {
  if (id.startsWith('sel-') && id.includes(':')) return id.split(':')[0];
  const c = jogo.estado.competicoes[id];
  if (c?.continental) return c.continental.copa;
  if (c?.grupo) return c.grupo.de;
  return id;
}

export function LogoCompeticao({
  jogo,
  id,
  tamanho = 28,
  rotulo,
}: {
  jogo: Jogo;
  id: string;
  tamanho?: number;
  rotulo?: string;
}) {
  const chave = chaveLogo(jogo, id);
  const caminho = jogo.pacote.logosCompeticoes?.[chave];
  const url = caminho ? `/dados/universos/${caminho}` : undefined;
  const nome =
    rotulo ?? jogo.estado.competicoes[id]?.nomeCurto ?? jogo.copas.regra(chave)?.nomeCurto ?? chave;

  if (url) {
    return (
      <img
        className="logo-comp do-pacote"
        src={url}
        alt={nome}
        title={nome}
        style={{ width: tamanho, height: tamanho }}
        draggable={false}
      />
    );
  }

  const copa =
    !!jogo.selecoes.regra(chave) ||
    !!jogo.copas.regra(chave) ||
    !!jogo.estado.competicoes[id]?.continental;

  return (
    <img
      className="logo-comp"
      src={urlSelo(chave, copa)}
      alt={nome}
      title={nome}
      style={{ width: tamanho, height: tamanho }}
      draggable={false}
    />
  );
}
