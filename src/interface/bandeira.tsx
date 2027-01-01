/** Bandeira do país (não é o escudo da seleção). Sem desenho para aquele lugar, não mostra nada. */
import dados from '../../dados/bandeiras.json';

const CODIGO = dados.paises as Record<string, string>;
export const temBandeira = (pais?: string) => !!pais && !!CODIGO[pais];
export function Bandeira({ pais, tamanho = 20, titulo = true }: { pais?: string; tamanho?: number; titulo?: boolean }) {
  const c = pais ? CODIGO[pais] : undefined; if (!c) return null;
  return <img className="bandeira" src={`/bandeiras/${c}.svg`} alt={titulo ? pais : ''} title={titulo ? pais : undefined} width={tamanho} height={Math.round(tamanho * 0.75)} loading="lazy" decoding="async" draggable={false} />;
}
