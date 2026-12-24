import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { ConversaContrato } from './conversa-contrato';
import { Jogo } from './jogo';

const jogo = Jogo.novo(
  universo as unknown as PacoteUniverso,
  5,
  'T',
  modos[2] as unknown as ModoJogo,
);
jogo.escolherClube(jogo.ligas().find((c) => c.id === 'nac-a')!.clubes[4]);
const clube = jogo.clubeDoGestor()!,
  elenco = jogo.elenco(clube.id).sort((a, b) => overall(b) - overall(a));
clube.financas.limiteFolha *= 4;
describe('conversa de contrato', () => {
  it('segue a ordem papel, anos e salário, e só avança com o sim', () => {
    const j = elenco[1];
    j.pers.ambicao = 80;
    j.contrato!.fim = jogo.estado.temporada;
    const c = new ConversaContrato(jogo, j, 'renovacao');
    expect(c.etapa).toBe('papel');
    expect(c.oferecerPapel('aposta').ok).toBe(false);
    expect(c.etapa).toBe('papel');
    expect(c.humor).toBeLessThan(1);
    expect(c.oferecerPapel('estrela').ok).toBe(true);
    expect(c.etapa).toBe('anos');
    const aceitos = [1, 2, 3, 4, 5].filter((n) => {
      const x = new ConversaContrato(jogo, j, 'renovacao');
      x.oferecerPapel('estrela');
      return x.oferecerAnos(n).ok;
    });
    expect(aceitos.length).toBeGreaterThan(0);
    expect(aceitos.length).toBeLessThan(5);
    expect(c.oferecerAnos(aceitos[0]).ok).toBe(true);
    expect(c.etapa).toBe('salario');
    const pede = jogo.demandaRenovacao(j),
      r = c.oferecerSalario(pede * 0.75, 0);
    expect(r.ok).toBe(false);
    expect(r.texto).toMatch(/R\$/);
    const s = c.oferecerSalario(pede * 1.3, 0);
    expect(s.ok, `${s.texto} ${s.aviso}`).toBe(true);
    expect(c.etapa).toBe('fechado');
    expect(j.contrato!.fim).toBeGreaterThan(jogo.estado.temporada);
    expect(j.promessa?.papel).toBe('estrela');
  });
  it('oferta ofensiva acaba com a paciência e ele esfria por uns dias', () => {
    const j = elenco[2];
    j.pers.ambicao = 20;
    const c = new ConversaContrato(jogo, j, 'renovacao');
    c.oferecerPapel('estrela');
    for (let n = 1; n <= 5 && c.etapa === 'anos'; n++) c.oferecerAnos(n);
    let n = 0;
    while (c.etapa === 'salario' && n++ < 9) c.oferecerSalario(1000, 0);
    expect(c.etapa).toBe('rompido');
    expect(n).toBeLessThan(5);
    const d = new ConversaContrato(jogo, j, 'renovacao');
    expect(d.etapa).toBe('rompido');
    expect(d.abrir()).toMatch(/dias/);
    jogo.estado.dia += 11;
    expect(new ConversaContrato(jogo, j, 'renovacao').etapa).toBe('papel');
    jogo.estado.dia -= 11;
  });
  it('insistir com ofertas razoáveis chega a um valor que fecha', () => {
    const j = elenco[3];
    j.pers.ambicao = 20;
    j.contrato!.fim = jogo.estado.temporada;
    const c = new ConversaContrato(jogo, j, 'renovacao');
    c.oferecerPapel('estrela');
    for (let n = 3; c.etapa === 'anos' && n > 0; n--) c.oferecerAnos(n);
    let v = jogo.demandaRenovacao(j) * 0.8,
      n = 0;
    while (c.etapa === 'salario' && n++ < 6) {
      const r = c.oferecerSalario(v, 0),
        m = r.texto.match(/R\$ ([\d.,]+) (mil|mi)/);
      if (m) v = Number(m[1].replace('.', '').replace(',', '.')) * (m[2] === 'mi' ? 1e6 : 1e3);
    }
    expect(c.etapa).toBe('fechado');
  });
});
