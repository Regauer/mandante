/** Logo oficial do Mandante (imagem original enviada pelo usuário, recortada). */
import emblemaUrl from './imagens/emblema.png';
import logoUrl from './imagens/logo-completa.png';

/** Só o escudo: menu lateral e lugares pequenos. */
export function Emblema({
  tamanho = 64,
  titulo = 'Mandante',
}: {
  tamanho?: number;
  titulo?: string;
}) {
  return (
    <img
      className="emblema"
      src={emblemaUrl}
      alt={titulo}
      width={tamanho}
      height={tamanho}
      draggable={false}
    />
  );
}

/** Logo completa com o nome e "Gerenciamento de clube". */
export function Logotipo({ tamanho = 320 }: { tamanho?: number }) {
  return (
    <img
      className="logotipo-img"
      src={logoUrl}
      alt="Mandante Football Manager — Gerenciamento de clube"
      width={tamanho}
      height={Math.round((tamanho * 680) / 624)}
      draggable={false}
    />
  );
}
