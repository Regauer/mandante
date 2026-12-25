import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import type { ModoJogo } from '../entidades/modo';
import type { PacoteUniverso } from '../gerador/pacote';
import { limiteDoBanco, porNoBanco, quemDaLugar, tirarDoBanco } from './banco';
import { escalar } from './escalacao';

const jogo = Jogo.novo(universo as unknown as PacoteUniverso, 7, 'Teste', modos[2] as unknown as ModoJogo); const id = jogo.ligas().find((c) => c.id === 'nac-a')!.clubes[5]; jogo.escolherClube(id);
const elenco = jogo.elenco(id), t = { ...jogo.clube(id).tatica, escalacao: null, banco: null };

describe('banco de reservas', () => {
  it('o limite muda com a competição e vale na partida', () => {
    expect([limiteDoBanco('BRA'), limiteDoBanco('ENG'), limiteDoBanco(null), limiteDoBanco('BRA', true)]).toEqual([12, 9, 12, 15]);
    expect(jogo.limiteBanco('nac-a')).toBe(12); expect(jogo.limiteBanco('eng-1')).toBe(9); expect(jogo.limiteBanco('copa-eng')).toBe(9); expect(jogo.limiteBanco('lib')).toBe(12);
    const p = jogo.proximaPartida(id)!; expect(jogo.entradaTime(id, p).banco).toHaveLength(12); expect(escalar(elenco, t, 9).banco).toHaveLength(9);
  });
  it('quem estava fora entra no banco e a escolha é respeitada', () => {
    const e = escalar(elenco, t), usados = new Set([...e.titulares.map((x) => x.jogador.id), ...e.banco.map((j) => j.id)]), novo = elenco.find((j) => !usados.has(j.id) && j.posicao !== 'GOL' && j.lesaoDias <= 0)!;
    const sai = quemDaLugar(e.banco, novo)!; expect(sai.posicao).not.toBe('GOL'); const ids = porNoBanco(e.banco, novo, 12); expect(ids).toHaveLength(12); expect(ids).toContain(novo.id); expect(ids).not.toContain(sai.id);
    const depois = escalar(elenco, { ...t, banco: ids }); expect(depois.banco.map((j) => j.id).sort()).toEqual([...ids].sort());
    const indicado = e.banco[3]; expect(porNoBanco(e.banco, novo, 12, indicado)).not.toContain(indicado.id); expect(porNoBanco(e.banco.slice(0, 5), novo, 12)).toHaveLength(6);
  });
  it('tirar chama outro de fora e o banco curto não perde o goleiro', () => {
    const e = escalar(elenco, t), usados = new Set([...e.titulares.map((x) => x.jogador.id), ...e.banco.map((j) => j.id)]), fora = elenco.filter((j) => !usados.has(j.id) && j.lesaoDias <= 0), sai = e.banco.find((j) => j.posicao !== 'GOL')!;
    const ids = tirarDoBanco(e.banco, sai, fora); expect(ids).not.toContain(sai.id); expect(ids).toHaveLength(12); expect(tirarDoBanco(e.banco, sai, [])).toContain(sai.id);
    const golPorUltimo = [...e.banco.filter((j) => j.posicao !== 'GOL'), ...e.banco.filter((j) => j.posicao === 'GOL')].map((j) => j.id); expect(escalar(elenco, { ...t, banco: golPorUltimo }, 9).banco.some((j) => j.posicao === 'GOL')).toBe(true);
  });
});
