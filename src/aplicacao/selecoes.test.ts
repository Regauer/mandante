import { describe, expect, it } from 'vitest';
import universo from '../../dados/universos/inventado/universo.json';
import modos from '../../dados/modos.json';
import { criarRng } from '../nucleo/aleatoriedade/rng';
import {
  diasDaJanela,
  montarChave,
  montarGrupos,
  placarPorForca,
} from '../nucleo/competicoes/selecoes';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { escalar } from '../nucleo/tatica/escalacao';
import { partes } from '../nucleo/tempo/datas';
import { Jogo } from './jogo';
import { pausasDeSelecoes, TORNEIOS } from './selecoes';

const novo = () => {
  const j = Jogo.novo(universo as unknown as PacoteUniverso, 11, 'Teste', modos[2] as ModoJogo);
  j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[0]);
  return j;
};

describe('regras das seleções', () => {
  it('janela: quinta e a terça seguinte, sempre dentro da pausa das ligas', () => {
    for (let ano = 2027; ano < 2035; ano++) {
      const [a, b] = diasDaJanela(ano, { mes: 9, dia: 1 });
      expect(partes(a).semana).toBe(4);
      expect(partes(b).semana).toBe(2);
      expect(pausasDeSelecoes(ano).some(([x, y]) => a >= x && b <= y)).toBe(true);
    }
  });

  it('grupos usam cada seleção uma vez e a chave não repete grupo quando dá para evitar', () => {
    const ids = Array.from({ length: 32 }, (_, i) => `t${i}`);
    const g = montarGrupos(ids, 8, criarRng(3));
    expect(new Set(g.flat()).size).toBe(32);
    expect(g.every((x) => x.length === 4)).toBe(true);
    const de = (id: string) => String(g.findIndex((x) => x.includes(id)));
    const l = [...g.map((x) => x[0]), ...g.map((x) => x[1])];
    const chave = montarChave(l, de);
    expect(new Set(chave.flat()).size).toBe(16);
    expect(chave.every(([a, b]) => de(a) !== de(b))).toBe(true);
  });

  it('o mais forte ganha mais, sem ganhar sempre', () => {
    const rng = criarRng(5);
    let v = 0,
      d = 0;
    for (let i = 0; i < 2000; i++) {
      const [a, b] = placarPorForca(rng, 82, 74, true, {
        golsBase: 1.22,
        porPonto: 0.062,
        mando: 0.2,
        elo: 32,
      });
      if (a > b) {
        v++;
      } else if (a < b) d++;
    }
    expect(v / 2000).toBeGreaterThan(0.55);
    expect(d).toBeGreaterThan(100);
  });

  it('todo torneio final cabe entre junho e julho, e só uma Copa a cada quatro anos', () => {
    expect(TORNEIOS.filter((t) => t.id === 'sel-mundo')).toHaveLength(1);
    for (const t of TORNEIOS.filter((x) => x.tipo === 'fase-final')) {
      expect(t.fases!.at(-1)!.dia).toBeLessThan(40);
    }
  });
});

describe('carreira na seleção', () => {
  it('a área só abre com convite, e a notificação acompanha a resposta', () => {
    const j = novo();
    const C = j.selecoes.carreira;
    const aviso = () => j.estado.caixa.filter((m) => m.acao?.tipo === 'conviteSelecao').at(-1)!;
    expect(C.aberta).toBe(false);
    C.convidar('sel:PAN');
    expect(C.aberta).toBe(true);
    expect(aviso().resolvida).toBeUndefined();
    C.recusar(C.st.convites[0].id);
    expect(C.aberta).toBe(false);
    expect(aviso().resolvida).toContain('recusou');
    C.convidar('sel:PER');
    C.st.convites[0].expira = j.estado.dia - 1;
    C.diario();
    expect(C.aberta).toBe(false);
    expect(aviso().resolvida).toContain('expirou');
    C.convidar('sel:CHI');
    C.propor(C.st.convites[0].id, C.st.convites[0].termos);
    expect(C.aberta).toBe(true);
    expect(aviso().resolvida).toContain('aceito');
  });

  it('convite: aceitar os termos dela fecha sempre, e a paciência acaba', () => {
    const j = novo(),
      C = j.selecoes.carreira;
    C.convidar('sel:PAN');
    const c = C.st.convites[0];
    expect(C.chance(c, c.termos)).toBe(1);
    expect(C.chance(c, { ...c.termos, meta: 'leve' })).toBeLessThan(1);
    expect(C.propor(c.id, c.termos).ok).toBe(true);
    expect(C.st.proximo?.selecaoId).toBe('sel:PAN');
    expect(C.st.convites).toHaveLength(0);
  });

  it('assume, convoca, joga pela vista e o clube fica sem os chamados', () => {
    const j = novo(),
      S = j.selecoes,
      C = S.carreira;
    C.convidar('sel:BRA');
    const c = C.st.convites[0];
    C.propor(c.id, { ...c.termos, inicio: 'agora', meta: 'ousada' });
    if (!C.st.proximo) {
      C.st.proximo = {
        selecaoId: 'sel:BRA',
        inicio: j.estado.dia,
        fim: j.estado.dia + 700,
        termos: c.termos,
        confianca: 60,
        jogos: 0,
        vitorias: 0,
        empates: 0,
        derrotas: 0,
      };
    }
    let p = null;
    for (let i = 0; i < 300 && !p; i++) {
      const x = j.continuar();
      if (x.tipo === 'jogo') {
        if (x.partida.mandanteId.startsWith('sel:')) {
          p = x.partida;
        } else {
          j.jogarDia();
        }
      }
    }
    expect(p).not.toBeNull();
    const v = S.vista()!;
    expect(v.estado.gestor.clubeId).toBe('sel:BRA');
    expect(j.estado.gestor.clubeId).not.toBe('sel:BRA');
    const elenco = S.elenco('sel:BRA');
    expect(elenco.length).toBeGreaterThanOrEqual(23);
    expect(escalar(elenco, S.st.times['sel:BRA'].tatica).titulares).toHaveLength(11);
    const real = elenco.map((x) => j.estado.jogadores[x.id]).find((x) => x?.clubeId)!;
    expect(real.naSelecao).toBeGreaterThan(0);
    expect(
      escalar(j.elenco(real.clubeId!), j.clube(real.clubeId!).tatica).titulares.some(
        (t) => t.jogador.id === real.id,
      ),
    ).toBe(false);
    const antes = JSON.stringify(j.estado.partidas.length);
    S.jogarHoje();
    expect(p!.placar).toBeDefined();
    expect(C.st.atual!.jogos).toBe(1);
    expect(JSON.stringify(j.estado.partidas.length)).toBe(antes);
    expect(S.jogoDeHoje()).toBeNull();
    const volta = Jogo.carregar(
      j.serializar(),
      universo as unknown as PacoteUniverso,
      modos[2] as ModoJogo,
    );
    expect(volta.selecoes.carreira.meuId).toBe('sel:BRA');
  }, 120000);
});
