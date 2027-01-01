import { expect, it } from 'vitest';
import type { EstadoJogo, Jogador } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { atualizarDoPacote, ligarAoPacote } from './atualizar-pacote';

const jogador = (id: string, mais: Partial<Jogador> = {}) => ({ id, nome: 'Zé Teste', nacionalidade: 'Portugal', anoNascimento: 2004, posicao: 'MC', clubeId: 'c2', foto: 'x/fotos-rosto/a.jpg', ...mais }) as Jogador;
const estado = (l: Jogador[]) => ({ clubes: { c1: { id: 'c1', nomeCurto: 'Azul' }, c2: { id: 'c2', nomeCurto: 'Verde' } }, jogadores: Object.fromEntries(l.map((j) => [j.id, j])), base: [], historico: [], temporada: 2030, gestor: {} }) as unknown as EstadoJogo;
const pacote = (l: object[]) => ({ nacionalidade: 'Portugal', clubesReais: [{ nomeCurto: 'Azul', jogadores: l }] }) as unknown as PacoteUniverso;
const real = { nome: 'Zé Teste', nacionalidade: 'Portugal', posicao: 'MC', anoNascimento: 2004, foto: 'x/fotos-rosto/a.jpg' };

it('quem mudou de clube e de posição não perde a foto ao abrir a carreira', () => { const j = jogador('a', { posicao: 'VOL' }); atualizarDoPacote(estado([j]), pacote([real])); expect(j.foto).toBe(real.foto); expect(j.semFoto).toBeUndefined(); });
it('dois com o mesmo nome, país e ano: na dúvida, ninguém recebe a foto do outro', () => { const a = jogador('a', { posicao: 'VOL', foto: undefined }), b = jogador('b', { posicao: 'ATA', foto: undefined }); expect(ligarAoPacote(estado([a, b]), pacote([real])).size).toBe(0); });
it('foto que não é a do pacote continua sendo retirada', () => { const j = jogador('a', { posicao: 'VOL', foto: 'x/fotos-rosto/outra.jpg' }); atualizarDoPacote(estado([j]), pacote([real])); expect(j.foto).toBeUndefined(); });
