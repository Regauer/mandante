import { memo, useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { Rosto } from './rosto';


/** Caminho servido da foto (o pacote guarda "real/fotos-rosto/x.jpg"). Saves antigos apontam para a foto original: usa o recorte no rosto. */
export function urlFoto(caminho?: string): string | null {
  if (!caminho) return null;
  const m = caminho.match(/^([^/]+)\/(?:fotos|fotos-int)\/([^/]+)\.\w+$/);
  return `/dados/universos/${m ? `${m[1]}/fotos-rosto/${m[2]}.jpg` : caminho}`;
}

/** Jogador real sem foto confirmada: contorno neutro, para ninguém aparecer com o rosto de outro. */
function Silhueta({ tamanho }: { tamanho: number }) {
  return <svg className="foto silhueta" width={tamanho} height={tamanho} viewBox="0 0 48 48" role="img" aria-label="Sem foto"><rect width="48" height="48" fill="#22304d" /><circle cx="24" cy="18.5" r="8.5" fill="#5d7196" /><path d="M7 48c0-10.500 7.500-17 17-17s17 6.500 17 17z" fill="#5d7196" /></svg>;
}

/** Foto real do jogador (quando o pacote tem) ou retrato ilustrado com a camisa do clube. */
export const FotoJogador = memo(function FotoJogador({ jogo, j, tamanho = 48 }: { jogo: Jogo; j: Jogador; tamanho?: number }) {
  const url = urlFoto(j.foto);
  const [falhou, setFalhou] = useState(false);
  // sem arquivo (pacote incompleto): silhueta
  if (url && !falhou) return <img className="foto" src={url} alt="" width={tamanho} height={tamanho} loading="lazy" decoding="async" draggable={false} onError={() => setFalhou(true)} />;
  if (j.semFoto || url) return <Silhueta tamanho={tamanho} />;
  const clube = j.clubeId ? jogo.estado.clubes[j.clubeId] : null;
  return <Rosto semente={j.id + j.nome} idade={jogo.idade(j) + 5} roupa={clube?.cores[0] ?? '#4a5568'} tamanho={tamanho} />;
});
