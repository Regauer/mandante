/** Logo de uma competição (liga, copa nacional, continental ou da FIFA). Sem imagem no pacote: selo com a sigla. */
import type { Jogo } from '../aplicacao/jogo';


/** Chave do logo: grupos continentais usam o logo da copa; grupos da Série D, o da Série D. */
export function chaveLogo(jogo: Jogo, id: string): string {
  const c = jogo.estado.competicoes[id];
  if (c?.continental) return c.continental.copa;
  if (c?.grupo) return 'serie-d';
  return id;
}

export function LogoCompeticao({ jogo, id, tamanho = 28, rotulo }: { jogo: Jogo; id: string; tamanho?: number; rotulo?: string }) {
  const chave = chaveLogo(jogo, id);
  const caminho = jogo.pacote.logosCompeticoes?.[chave];
  const url = caminho ? `/dados/universos/${caminho}` : undefined;
  const nome = rotulo ?? jogo.estado.competicoes[id]?.nomeCurto ?? jogo.copas.regra(chave)?.nomeCurto ?? chave;
  if (url) return <img className="logo-comp" src={url} alt={nome} title={nome} style={{ width: tamanho, height: tamanho }} draggable={false} />;
  const sigla = nome.replace(/[^A-Za-zÀ-ú0-9 ]/g, '').split(' ').filter(Boolean).map((w) => (/^\d/.test(w) ? w : w[0])).join('').slice(0, 3).toUpperCase();
  return <span className="logo-comp sigla" style={{ width: tamanho, height: tamanho, fontSize: Math.max(9, tamanho * 0.34) }} title={nome} aria-label={nome}>{sigla}</span>;
}
