/** Fogos e papel picado num quadro só (canvas): leve, para no fim e não prende a tela. */
import { useEffect, useRef } from 'react';
import { prefs } from './preferencias';

interface Faisca { x: number; y: number; vx: number; vy: number; vida: number; dura: number; cor: string; papel: boolean; giro: number }
export function Fogos({ cores, forca = 1, segundos = 9, atraso = 0 }: { cores: string[]; forca?: number; segundos?: number; atraso?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!; if (!prefs().animacoes || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const L = (cv.width = cv.clientWidth), A = (cv.height = cv.clientHeight), l: Faisca[] = []; let quadro = 0, t = -atraso, antes = performance.now(), proximo = 0, n = 0; let s = 7; const sorte = () => (s = (Math.imul(s, 48271) >>> 0) % 2147483647) / 2147483647;
    const estoura = () => { const x = L * (0.12 + sorte() * 0.76), y = A * (0.1 + sorte() * 0.36), cor = cores[n++ % cores.length], q = Math.round(34 * forca); for (let i = 0; i < q; i++) { const a = (i / q) * Math.PI * 2, v = 130 + sorte() * 150; l.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0, dura: 1 + sorte() * 0.7, cor: i % 5 ? cor : '#fff', papel: false, giro: 0 }); } };
    const papeis = () => { for (let i = 0; i < 3 * forca; i++) l.push({ x: sorte() * L, y: -10, vx: (sorte() - 0.5) * 60, vy: 70 + sorte() * 90, vida: 0, dura: 7, cor: cores[Math.floor(sorte() * cores.length)], papel: true, giro: sorte() * 6 }); };
    const passo = (agora: number) => {
      const d = Math.min(0.04, (agora - antes) / 1000); antes = agora; t += d; if (t < segundos || l.length) quadro = requestAnimationFrame(passo); if (t < 0) return;
      if (t < segundos) { if (t >= proximo) { estoura(); if (forca > 1) estoura(); proximo = t + 0.35 + sorte() * 0.55; } if (l.length < 420) papeis(); }
      g.clearRect(0, 0, L, A);
      for (let i = l.length - 1; i >= 0; i--) {
        const p = l[i]; p.vida += d; if (p.vida > p.dura || p.y > A + 12) { l.splice(i, 1); continue; } p.x += p.vx * d; p.y += p.vy * d; g.fillStyle = p.cor;
        if (p.papel) { p.giro += d * 5; p.vx += Math.sin(p.giro) * 40 * d; g.globalAlpha = 0.95; g.save(); g.translate(p.x, p.y); g.rotate(p.giro); g.fillRect(-5, -3 * Math.abs(Math.cos(p.giro)), 10, 6 * Math.abs(Math.cos(p.giro)) + 1); g.restore(); }
        else { p.vx *= 1 - 1.6 * d; p.vy = p.vy * (1 - 1.6 * d) + 70 * d; g.globalAlpha = 1 - p.vida / p.dura; g.beginPath(); g.arc(p.x, p.y, 2.4, 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
    };
    quadro = requestAnimationFrame(passo); return () => cancelAnimationFrame(quadro);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="fogos" aria-hidden="true" />;
}
