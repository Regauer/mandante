/** Distribui as peças no campo desenhado sem que o nome ou a foto de uma cubra a outra. Só mexe no desenho: a posição de verdade é a da tática. Tudo em % do campo. */
export interface NaTela { left: number; top: number }
/** `larg` e `alt`: quanto cada peça ocupa (foto, nota e nome). `presos`: quem não sai do lugar (o goleiro). */
export function semBater<T extends NaTela>(l: T[], larg: number, alt: number, presos: (i: number) => boolean = () => false): T[] {
  const r = l.map((p) => ({ ...p })), topo = Math.min(8, ...l.map((p) => p.top)), pe = Math.max(...l.map((p) => p.top));
  for (let volta = 0; volta < 400; volta++) {
    let mexeu = false; const soma = r.map(() => ({ x: 0, y: 0 })); // todos andam juntos: os dois lados do campo ficam iguais
    for (let i = 0; i < r.length; i++) for (let k = i + 1; k < r.length; k++) {
      const a = r[i], b = r[k], dx = b.left - a.left, dy = b.top - a.top, ox = larg - Math.abs(dx), oy = alt - Math.abs(dy); if (ox <= 0.1 || oy <= 0.1) continue; mexeu = true;
      const A = presos(i), B = presos(k); if (A && B) continue; const pa = A ? 0 : B ? 1 : 0.5, lado = ox / larg < oy / alt, s = lado ? Math.sign(dx) || 1 : Math.sign(dy) || 1, q = (lado ? ox : oy) + 0.05;
      if (lado) { soma[i].x -= s * q * pa; soma[k].x += s * q * (1 - pa); } else { soma[i].y -= s * q * pa; soma[k].y += s * q * (1 - pa); }
    }
    for (const [i, p] of r.entries()) { p.left = p.left + soma[i].x * 0.6; p.top = p.top + soma[i].y * 0.6; p.left = Math.min(91, Math.max(9, p.left)); p.top = Math.min(pe, Math.max(topo, p.top)); }
    if (!mexeu) break;
  }
  return r;
}
