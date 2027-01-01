/** Gaveta de reservas embaixo do campo: abre puxando a alça ou com um clique. Serve ao gerenciamento do time e ao intervalo. */
import { useEffect, useRef, useState } from 'react';
import { toque } from './sons';

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const ALCA = 56;

/** `alturas` recebe a altura do espaço e devolve os degraus: fechada, metade e aberta. */
export function useGaveta(alturas: (h: number) => [number, number, number]) {
  const [nivel, setNivel] = useState(0), ref = useRef<HTMLDivElement>(null), [altura, setAltura] = useState<number | null>(null), arrastou = useRef(false), aberta = nivel > 0;
  const degraus = () => alturas(ref.current?.parentElement?.clientHeight ?? 640);
  const puxar = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const y0 = e.clientY, h0 = ref.current!.getBoundingClientRect().height, niveis = degraus(); arrastou.current = false; let h = h0, ultimoY = y0, sentido = 0;
    const mover = (m: PointerEvent) => { if (!arrastou.current && Math.abs(m.clientY - y0) < 5) return; arrastou.current = true; m.preventDefault(); if (m.clientY !== ultimoY) sentido = Math.sign(ultimoY - m.clientY); ultimoY = m.clientY; h = limitar(h0 + y0 - m.clientY, ALCA, niveis[2]); setAltura(h); };
    const fim = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', fim); removeEventListener('pointercancel', fim); setAltura(null); if (!arrastou.current) return;
      // para onde a mão ia: um empurrão curto já leva ao próximo degrau
      const alvo = h + sentido * 70, perto = niveis.map((x, i) => ({ i, d: Math.abs(x - alvo) })).sort((a, b) => a.d - b.d)[0].i; toque('soltar'); setNivel(perto);
    };
    addEventListener('pointermove', mover, { passive: false }); addEventListener('pointerup', fim); addEventListener('pointercancel', fim);
  };
  const alca = { 'aria-expanded': aberta, title: 'Arraste para cima ou clique', onPointerDown: puxar, onClick: () => { if (arrastou.current) { arrastou.current = false; return; } setNivel(aberta ? 0 : 1); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setNivel((n) => limitar(n + (e.key === 'ArrowUp' ? 1 : -1), 0, 2)); } } };
  return { ref, nivel, setNivel, aberta, altura, alca, sobre: (p: { x: number; y: number }) => { const r = ref.current?.getBoundingClientRect(); return !!r && p.x >= r.left && p.x <= r.right && p.y >= r.top - 4; } };
}
/** Com alguém na mão, a gaveta desce para mostrar o campo e volta quando o ponteiro passa por cima dela. */
export function useGavetaAoPuxar(levando: boolean, sobre: boolean, setNivel: (f: (n: number) => number) => void) { useEffect(() => { if (levando) setNivel((n) => (sobre ? Math.max(1, n) : 0)); }, [levando, sobre]); } // eslint-disable-line react-hooks/exhaustive-deps
