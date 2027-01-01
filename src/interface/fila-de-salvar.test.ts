import { expect, it } from 'vitest';
import { filaDeSalvar } from './fila-de-salvar';

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
it('o resultado do jogo é gravado mesmo quando o salvamento de antes desiste', async () => {
  let valor = 1, desistir = false; const disco: number[] = [], salvar = filaDeSalvar(async (_a, antes) => { const v = valor; await espera(10); if (antes && desistir) return false; disco.push(v); return true; });
  void salvar(true, true); await espera(2); desistir = true; valor = 2; expect(await salvar(true)).toBe(true); expect(disco).toEqual([2]);
});
it('nunca há duas gravações juntas, e sair espera uma que comece depois do pedido', async () => {
  let valor = 1, juntas = 0, maior = 0; const disco: number[] = [], salvar = filaDeSalvar(async () => { juntas++; maior = Math.max(maior, juntas); const v = valor; await espera(6); disco.push(v); juntas--; return true; });
  void salvar(true); await espera(1); valor = 2; await Promise.all([salvar(false), salvar(false), salvar(true), salvar(true)]); expect(maior).toBe(1); expect(disco.at(-1)).toBe(2); expect(disco).toHaveLength(4);
});
it('erro numa gravação não trava as próximas', async () => { let n = 0; const salvar = filaDeSalvar(async () => { if (!n++) throw new Error('disco cheio'); return true; }); expect(await salvar(false)).toBe(false); expect(await salvar(true)).toBe(true); });
