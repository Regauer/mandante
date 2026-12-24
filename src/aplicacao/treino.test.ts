import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { familiaridade, overall } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { atualizarDoPacote } from './atualizar-pacote';
import { Jogo } from './jogo';

const pacote = universo as unknown as PacoteUniverso;
const novo = (p = pacote) => {
  const j = Jogo.novo(p, 7, 'Teste', modos[2] as unknown as ModoJogo);
  j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[5]);
  return j;
};

describe('treino individual', () => {
  const jogo = novo(),
    T = jogo.treino,
    elenco = jogo.elenco(jogo.estado.gestor.clubeId!),
    meia = elenco.find((j) => j.posicao === 'MC' || j.posicao === 'VOL')!;
  it('posição parecida e já conhecida sai mais rápido; goleiro não vira jogador de linha', () => {
    meia.posicao = 'MC';
    meia.secundarias = {};
    const dias = (p: string) => T.posicoes(meia).find((x) => x.posicao === p)!.dias;
    expect(dias('MEI')).toBeLessThan(dias('PD'));
    expect(dias('PD')).toBeLessThan(dias('ZAG') + 1);
    expect(T.posicoes(meia).some((x) => x.posicao === 'GOL')).toBe(false);
    const semSaber = dias('PD');
    meia.secundarias = { PD: 70 };
    expect(dias('PD')).toBeLessThan(semSaber * 0.6);
    meia.secundarias = {};
    expect(T.posicoes(elenco.find((j) => j.posicao === 'GOL')!)).toHaveLength(0);
  });
  it('termina no prazo, lesão pausa e a posição principal pode mudar', () => {
    expect(T.comecar(meia.id, { posicao: 'MEI' }).ok).toBe(true);
    const dias = meia.aprendizado!.dias;
    meia.lesaoDias = 3;
    T.diario();
    expect(meia.aprendizado!.feito).toBe(0);
    meia.lesaoDias = 0;
    for (let i = 0; i < dias - 2; i++) T.diario();
    expect(meia.aprendizado).toBeDefined();
    T.aposJogo(new Map([[meia.id, 'MEI']]));
    expect(meia.aprendizado).toBeUndefined();
    expect(familiaridade(meia, 'MEI')).toBeGreaterThanOrEqual(92);
    expect(jogo.estado.caixa.at(-1)!.titulo).toContain('aprendeu');
    expect(T.tornarPrincipal(meia.id, 'MEI').ok).toBe(true);
    expect(meia.posicao).toBe('MEI');
    expect(familiaridade(meia, 'MC')).toBe(95);
  });
  it('respeita as vagas do CT e o limite de características', () => {
    const outros = elenco.filter((j) => j !== meia && j.posicao !== 'GOL');
    let n = 0;
    for (const j of outros)
      if (T.comecar(j.id, { posicao: j.posicao === 'MC' ? 'VOL' : 'MC' }).ok) n++;
    expect(n).toBe(T.vagas());
    for (const j of T.emCurso()) T.parar(j.id);
    const o = T.caracteristicas(meia)[0];
    if (o) {
      T.comecar(meia.id, o);
      for (let i = 0; i <= o.dias; i++) T.diario();
      expect(meia.caracteristicas).toContain(o.caracteristica);
    }
    meia.caracteristicas = ['garcom', 'lider', 'driblador', 'chuteDeLonge'];
    expect(T.caracteristicas(meia)).toHaveLength(0);
  });
});

describe('carreira salva recebe o pacote revisto', () => {
  it('homônimos ficam com a própria foto, sem prova fica sem foto e o geral sobe uma vez', () => {
    const p = structuredClone(pacote) as PacoteUniverso;
    p.revisao = 0;
    const cs = p.clubesReais!.filter((c) => c.competicao === 'nac-a').slice(0, 3),
      alvo = cs.map((c) => c.jogadores.find((j) => j.posicao === 'ZAG')!);
    alvo.forEach((j, i) => {
      j.nome = j.apelido = 'João Teste';
      j.nacionalidade = 'Brasil';
      j.anoNascimento = 1996 + i * 3;
      j.nivel = 60;
      j.potencial = 62;
    });
    const jogo = Jogo.novo(p, 3, 'T', modos[2] as unknown as ModoJogo),
      e = jogo.estado,
      js = Object.values(e.jogadores).filter((j) => j.nome === 'João Teste'),
      de = (i: number) =>
        js.find((j) => e.clubes[j.clubeId!].nomeCurto === cs[i].nomeCurto) as Jogador;
    expect(js).toHaveLength(3);
    js.forEach((j) => {
      j.foto = 'errada.jpg';
    });
    alvo[0].foto = 'a.jpg';
    alvo[1].foto = 'b.jpg';
    alvo[0].nivel = 71;
    alvo[0].potencial = 80;
    p.revisao = 1;
    atualizarDoPacote(e, p);
    expect([de(0).foto, de(1).foto, de(2).foto]).toEqual(['a.jpg', 'b.jpg', undefined]);
    expect(Math.abs(overall(de(0)) - 71)).toBeLessThanOrEqual(1);
    expect(de(0).ocultos.potencial).toBeGreaterThanOrEqual(80);
    alvo[0].nivel = 80;
    atualizarDoPacote(e, p);
    expect(overall(de(0))).toBeLessThan(74);
  });
});
