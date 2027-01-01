/** Tamanho de um pedaço da tela, em px, acompanhando a janela. Zero até a primeira medida. */
import { useLayoutEffect, useState, type RefObject } from 'react';

export function useMedida(ref: RefObject<HTMLElement | null>): { w: number; h: number } {
  const [m, setM] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return; const ler = () => setM((a) => (a.w === el.clientWidth && a.h === el.clientHeight ? a : { w: el.clientWidth, h: el.clientHeight }));
    ler(); if (typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(ler); o.observe(el); return () => o.disconnect();
  }, [ref]);
  return m;
}
/** Quanto a peça ocupa do campo, em %. Antes da primeira medida vale o tamanho comum; o teto é o que cabe com cinco linhas. */
export const parteDoCampo = (campo: { w: number; h: number }, larg: number, alt: number) => ({ larg: campo.w ? Math.min(27, (larg / campo.w) * 100) : 21, alt: campo.h ? Math.min(19.5, (alt / campo.h) * 100) : 19 });
