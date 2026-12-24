import { beforeEach, describe, expect, it } from 'vitest';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { necessidades } from '../nucleo/mercado/olheiro';
import { Jogo } from './jogo';

const modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!;

const novo = (semente = 5) => {
  const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, semente, 'Teste', modo);
  j.escolherClube(Object.values(j.estado.clubes).sort((a, b) => b.reputacao - a.reputacao)[5].id);
  return j;
};
let jogo: Jogo;
beforeEach(() => {
  jogo = novo();
});

describe('olheiros', () => {
  it('o clube já vem com um olheiro que procura o que o elenco precisa', () => {
    expect(jogo.olheiros.lista()).toHaveLength(1);
    const achados = jogo.olheiros.achados();
    const precisa = jogo.olheiros
      .necessidades()
      .slice(0, 3)
      .map((n) => n.posicao);
    expect(achados.length).toBeGreaterThan(0);
    expect(achados.length).toBeLessThanOrEqual(12);
    for (const x of achados) {
      expect(precisa).toContain(x.a.posicao);
      expect(x.j.clubeId).not.toBe(jogo.estado.gestor.clubeId);
    }
  });

  it('não diz que falta alguém numa posição que tem dono', () => {
    const meu = jogo.elenco(jogo.estado.gestor.clubeId!);
    const pontas = meu.filter((j) => j.posicao === 'PD' || j.posicao === 'PE');
    for (const j of pontas) {
      j.posicao = 'PD';
      j.secundarias = {};
    }
    if (!pontas.length) {
      const j = meu.find((x) => x.posicao === 'ATA')!;
      j.posicao = 'PD';
      j.secundarias = {};
    }
    const n = necessidades(
      meu,
      ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'],
      (j) => jogo.idade(j),
    );
    expect(n.find((x) => x.posicao === 'PD')?.motivo).not.toBe('vazio');
    for (const x of n) {
      if (x.motivo === 'vazio') expect(meu.some((j) => j.posicao === x.posicao)).toBe(false);
    }
  });

  it('mesma semente, mesmos achados', () => {
    expect(
      novo()
        .olheiros.achados()
        .map((x) => x.j.id),
    ).toEqual(jogo.olheiros.achados().map((x) => x.j.id));
  });

  it('sem olheiro não há achados, nem depois de semanas', () => {
    jogo.olheiros.dispensar(jogo.olheiros.lista()[0].id);
    for (let i = 0; i < 12; i++) {
      jogo.olheiros.diario();
    }
    expect(jogo.olheiros.achados()).toHaveLength(0);
    expect(jogo.olheiros.custoMensal()).toBe(0);
  });

  it('a missão nova troca a lista e respeita posição e idade', () => {
    const o = jogo.olheiros.lista()[0];
    jogo.olheiros.definirMissao(o.id, 'ATA', 'promessa');
    expect(o.achados).toHaveLength(0);
    jogo.estado.dia = o.proximo;
    jogo.olheiros.diario();
    for (const x of jogo.olheiros.achados()) {
      expect(x.a.posicao).toBe('ATA');
      expect(jogo.idade(x.j)).toBeLessThanOrEqual(21);
    }
  });

  it('contrata até o limite, e quem foi descartado não volta', () => {
    const n = jogo.olheiros.candidatos()[0].nivel;
    expect(jogo.olheiros.contratar(n).ok).toBe(true);
    expect(jogo.olheiros.contratar(n).ok).toBe(true);
    expect(jogo.olheiros.contratar(n).ok).toBe(false);
    const alvo = jogo.olheiros.achados()[0].j.id;
    const dono = jogo.olheiros.achados()[0].o;
    jogo.olheiros.descartar(alvo);
    jogo.estado.dia = dono.proximo;
    jogo.olheiros.diario();
    expect(dono.achados.some((a) => a.jogadorId === alvo)).toBe(false);
  });
});

it('todo mês com jogos tem três desafios comuns, um médio e um difícil, com prêmios crescentes', () => {
  jogo.estado.dia =
    jogo.partidasDoClube(jogo.estado.gestor.clubeId!).filter((p) => !p.jogada)[2].dia - 12;
  jogo.vivencia.criarDesafios();
  const ds = jogo.estado.desafios!;
  const de = (n: string) => ds.filter((d) => d.nivel === n);
  const comuns = de('comum');
  const [medio] = de('medio');
  const [dificil] = de('dificil');
  expect(ds).toHaveLength(5);
  expect(comuns).toHaveLength(3);
  expect(medio.premio).toBeGreaterThan(Math.max(...comuns.map((d) => d.premio)));
  expect(dificil.premio).toBeGreaterThan(medio.premio * 1.4);
  expect(new Set(ds.map((d) => d.id)).size).toBe(ds.length);
  for (const d of ds) {
    expect(jogo.vivencia.textoDesafio(d)).not.toMatch(/\{n\}|^$/);
  }
});
