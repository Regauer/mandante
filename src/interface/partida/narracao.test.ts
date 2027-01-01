import { expect, it } from 'vitest';
import type { EventoPartida, Jogador } from '../../nucleo/entidades/tipos';
import { narrar } from './narracao';

const quem = (id?: string) => ({ apelido: id === 'z' ? 'Zagueiro' : 'Atacante' }) as Jogador, time = (l: 0 | 1) => (l ? 'Fora' : 'Casa'), diz = (e: Partial<EventoPartida>, i: number) => narrar(quem, { min: 1, seg: 0, lado: 0, x: 10, y: 3, ...e } as EventoPartida, i, time)!;
it('no bloqueio, quem trava é o zagueiro e quem chuta é o atacante', () => { for (let i = 0; i < 8; i++) expect(diz({ tipo: 'bloqueio', lado: 1, jogadorId: 'z', outroId: 'a' }, i)).toMatch(/Zagueiro (trava|bloqueia)|Atacante bate e Zagueiro|Atacante para em Zagueiro/); });
it('só fala "de longe" quando o chute foi de longe', () => { for (let i = 0; i < 12; i++) { expect(diz({ tipo: 'fora', jogadorId: 'a', x: 10, xg: 0.05 }, i)).not.toMatch(/longe|fora da área/); expect(diz({ tipo: 'fora', jogadorId: 'a', x: 7, xg: 0.02 }, i)).toMatch(/longe|fora da área/); expect(diz({ tipo: 'gol', jogadorId: 'a', x: 10 }, i)).not.toMatch(/GOLAÇO/i); } });
it('não repete a mesma frase duas vezes seguidas', () => { let antes = ''; for (let i = 0; i < 40; i += 4) { const f = diz({ tipo: 'escanteio' }, i); expect(f).not.toBe(antes); antes = f; } });
