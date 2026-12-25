import { describe, expect, it } from 'vitest';
import { criarRng } from '../aleatoriedade/rng';
import { overallAtributos } from '../entidades/overall';
import type { Jogador, Posicao } from '../entidades/tipos';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import type { ModoJogo } from '../entidades/modo';
import type { PacoteUniverso } from '../gerador/pacote';
import { chanceAposentadoria, evoluirMensal, pesoDaIdade } from './evolucao';

const jogo = Jogo.novo(universo as unknown as PacoteUniverso, 7, 'Teste', modos[2] as unknown as ModoJogo), todos = Object.values(jogo.estado.jogadores);
const de = (pos: Posicao, nota: number, jogos: number): Jogador => { const j = structuredClone(todos.find((x) => x.posicao === pos && overallAtributos(x.atr, pos) > 70)!); j.temporada = { ...j.temporada, jogos, notaSoma: nota * jogos }; j.ocultos.potencial = 70; j.pers.profissionalismo = 65; return j; };
const ano = (pos: Posicao, idade: number, nota: number, minutos: number) => { let soma = 0; for (let s = 0; s < 12; s++) { const j = de(pos, nota, minutos ? 12 : 0), rng = criarRng(s + 1), a = overallAtributos(j.atr, pos); for (let m = 0; m < 12; m++) evoluirMensal(rng, j, idade, 70, minutos, minutos ? nota : 0); soma += overallAtributos(j.atr, pos) - a; } return soma / 12; };

describe('veteranos', () => {
  it('goleiro de 39 que joga sempre e bem se mantém; parado ou mal, cai', () => {
    const bem = ano('GOL', 39, 6.78, 360), parado = ano('GOL', 39, 0, 0), mal = ano('GOL', 39, 6.0, 360);
    expect(bem).toBeGreaterThan(-0.6); expect(parado).toBeLessThan(-2); expect(mal).toBeLessThan(parado);
  });
  it('vale para qualquer posição, e jogar pouco não segura', () => {
    expect(ano('MC', 36, 7.2, 360)).toBeGreaterThan(-0.6); expect(ano('ATA', 36, 6.4, 360)).toBeLessThan(-2);
    expect(pesoDaIdade(de('ZAG', 7, 10), 36, 90, 7)).toBe(1); expect(pesoDaIdade(de('ZAG', 7, 10), 36, 270, 7)).toBeLessThan(0.1);
  });
  it('titular em forma costuma jogar mais um ano', () => {
    const j = de('GOL', 6.9, 30); expect(chanceAposentadoria(j, 39, false)).toBeLessThan(0.4); expect(chanceAposentadoria(de('GOL', 6.2, 30), 39, false)).toBe(0.9);
  });
});
