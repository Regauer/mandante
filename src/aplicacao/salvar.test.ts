import { describe, expect, it } from 'vitest';
import { Jogo } from './jogo';
import { salvarAosPoucos } from '../interface/persistencia';
import universo from '../../dados/universos/ficticio/universo.json';
import modos from '../../dados/modos.json';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import type { ModoJogo } from '../nucleo/entidades/modo';

describe('salvar aos poucos', () => {
  it('dá o mesmo texto de uma vez só', () => {
    const j = Jogo.novo(universo as unknown as PacoteUniverso, 3, 'Teste', modos[1] as ModoJogo);
    expect([...j.partesDoSave()].join('')).toBe(j.serializar());
  });
  it('começa de novo se a carreira muda no meio', async () => {
    let voltas = 0, versao = 0; const guardou = globalThis.indexedDB;
    const partes = function* () { voltas++; for (let i = 0; i < 6; i++) { const f = performance.now() + 7; while (performance.now() < f) { /* gasta a fatia */ } if (voltas === 1 && i === 3) versao++; yield String(i); } };
    // sem banco no teste: chega até a gravação e só ela falha
    await expect(salvarAosPoucos('x', '', partes, () => versao)).rejects.toThrow(); expect(voltas).toBe(2); expect(globalThis.indexedDB).toBe(guardou);
  });
});
