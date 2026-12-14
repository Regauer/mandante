import { describe, expect, it } from 'vitest';
import regras from '../../dados/mercado.json';
import { barganhar, iniciarBarganha, type RegrasBarganha } from './mercado/valor';

const R = regras.barganha as RegrasBarganha;

describe('barganha do clube vendedor', () => {
  it('cede até um meio-termo quando a oferta passa do piso', () => {
    // alvo ~3,15 mi: pede ~3,4 mi, piso ~2,9 mi
    let b = iniciarBarganha(3.15e6, false, R);
    expect(b.pedido).toBe(3.4e6);
    const r1 = barganhar(b, 3.2e6, R);
    expect(r1.resposta.tipo).toBe('contraproposta');
    const contra = (r1.resposta as { valor: number }).valor;
    expect(contra).toBeGreaterThan(3.2e6);
    expect(contra).toBeLessThan(3.4e6);
    b = r1.barganha;
    const r2 = barganhar(b, 3.3e6, R);
    expect(r2.resposta.tipo).toBe('aceita');
  });

  it('baixa um pouco o pedido para ofertas razoáveis abaixo do piso', () => {
    const b = iniciarBarganha(3.15e6, false, R);
    const r = barganhar(b, 2.5e6, R);
    expect(r.resposta.tipo).toBe('contraproposta');
    expect((r.resposta as { valor: number }).valor).toBeLessThan(b.pedido);
    expect((r.resposta as { valor: number }).valor).toBeGreaterThanOrEqual(Math.round(b.piso / 1e5) * 1e5 - 1e5);
  });

  it('perde a paciência com ofertas muito baixas', () => {
    let b = iniciarBarganha(3.15e6, false, R);
    let esgotou = false;
    for (let i = 0; i < 3 && !esgotou; i++) { const r = barganhar(b, 1e6, R); b = r.barganha; esgotou = r.esgotou; }
    expect(esgotou).toBe(true);
  });
});
