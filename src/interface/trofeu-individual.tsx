/** Troféus de jogador: foto do pacote quando existe (a da própria liga vem antes); sem ela, uma peça própria em 3D para cada prêmio. */
import type { Jogo } from '../aplicacao/jogo';
import { arteDoTrofeu } from './trofeu';

const IGUAL: Record<string, string> = { artilheiro: 'gols', revelacao: 'jovem' };
export function TrofeuIndividual({ jogo, id, compId, tamanho = 72, classe = '' }: { jogo: Jogo; id: string; compId?: string; tamanho?: number; classe?: string }) {
  const T = jogo.pacote.trofeus, foto = (compId && T?.[`${id}:${compId}`]) || T?.[id], forma = jogo.premios.taca(id);
  return <img className={`trofeu-img ${classe}`} src={foto ? `/dados/universos/${foto}` : arteDoTrofeu(IGUAL[forma] ?? forma) ?? arteDoTrofeu('craque')} alt={`Troféu: ${jogo.premios.nome(id)}`} style={{ height: tamanho, maxWidth: tamanho * 1.1, objectFit: 'contain' }} draggable={false} />;
}
