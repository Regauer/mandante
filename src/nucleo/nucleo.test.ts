import { describe, expect, it } from 'vitest';
import { criarRng, derivarSemente } from './aleatoriedade/rng';
import { classificacao, gerarConfrontos } from './competicoes/liga';
import { overall } from './entidades/overall';
import type { Competicao, Partida } from './entidades/tipos';
import { contextoLab, jogar, montarTimes } from '../laboratorio/partidas';
import { Jogo } from '../aplicacao/jogo';
import type { PacoteUniverso } from './gerador/pacote';
import { validarPacote } from './gerador/pacote';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from './entidades/modo';
const modos = modosJson as ModoJogo[];
const modo = (id: string) => modos.find((m) => m.id === id)!;

const pacote = pacoteJson as unknown as PacoteUniverso;

describe('aleatoriedade', () => {
  it('mesma semente gera a mesma sequência', () => {
    const a = criarRng(42);
    const b = criarRng(42);
    for (let i = 0; i < 100; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it('estado salvo reproduz a continuação', () => {
    const a = criarRng(7);
    for (let i = 0; i < 10; i++) {
      a.normal(0, 1);
    }
    const b = criarRng(a.estado());
    expect(a.next()).toBe(b.next());
  });

  it('sementes derivadas diferem por chave', () => {
    expect(derivarSemente(1, 'p1')).not.toBe(derivarSemente(1, 'p2'));
  });
});

describe('competições', () => {
  it('pontos corridos: cada clube enfrenta cada outro uma vez por turno, com mando invertido', () => {
    const clubes = Array.from({ length: 20 }, (_, i) => `c${i}`);
    const rodadas = gerarConfrontos(clubes, 2, criarRng(1));
    expect(rodadas.length).toBe(38);
    for (const r of rodadas) {
      expect(new Set(r.flat()).size).toBe(20);
    }
    const pares = new Map<string, number>();
    for (const [m, v] of rodadas.flat()) {
      pares.set(`${m}|${v}`, (pares.get(`${m}|${v}`) ?? 0) + 1);
    }
    expect(pares.size).toBe(380);
    for (const n of pares.values()) {
      expect(n).toBe(1);
    }
  });

  it('classificação ordena por pontos, vitórias e saldo', () => {
    const comp = {
      id: 'x',
      clubes: ['a', 'b', 'c'],
      pontos: { vitoria: 3, empate: 1, derrota: 0 },
    } as unknown as Competicao;
    const p = (m: string, v: string, gm: number, gv: number): Partida => ({
      id: m + v,
      competicaoId: 'x',
      rodada: 1,
      dia: 1,
      mandanteId: m,
      visitanteId: v,
      jogada: true,
      placar: [gm, gv],
    });
    const tab = classificacao(comp, [p('a', 'b', 2, 0), p('b', 'c', 1, 1), p('c', 'a', 3, 0)]);
    expect(tab.map((l) => l.clubeId)).toEqual(['c', 'a', 'b']);
    expect(tab[0].pontos).toBe(4);
  });
});

describe('gerador', () => {
  it('pacote fictício é válido', () => {
    expect(validarPacote(pacote)).toEqual([]);
  });

  it('elencos coerentes com a reputação: clube grande é mais forte', () => {
    const ctx = contextoLab(5);
    const [fraco, , forte] = montarTimes(ctx, 3, 40, 90);
    const media = (e: typeof fraco.elenco) => e.reduce((s, j) => s + overall(j), 0) / e.length;
    expect(media(forte.elenco)).toBeGreaterThan(media(fraco.elenco) + 10);
    expect(fraco.elenco.filter((j) => j.posicao === 'GOL').length).toBe(3);
  });

  it('goleiros são mais altos que pontas, em média', () => {
    const ctx = contextoLab(9);
    const todos = montarTimes(ctx, 10, 50, 80).flatMap((t) => t.elenco);
    const alt = (p: string) => {
      const l = todos.filter((j) => j.posicao === p);
      return l.reduce((s, j) => s + j.altura, 0) / l.length;
    };
    expect(alt('GOL')).toBeGreaterThan(alt('PD') + 8);
  });
});

describe('motor de partidas', () => {
  it('mesma semente, mesma partida', () => {
    const ctx = contextoLab(3);
    const [a, b] = montarTimes(ctx, 2, 60, 70);
    const r1 = jogar(a, b, 999);
    const r2 = jogar(a, b, 999);
    expect(r1.placar).toEqual(r2.placar);
    expect(r1.estat).toEqual(r2.estat);
  });

  it('time muito mais forte vence com frequência, mas não sempre', () => {
    const ctx = contextoLab(4);
    const [fraco, forte] = montarTimes(ctx, 2, 35, 90);
    let vitorias = 0;
    for (let i = 0; i < 200; i++) {
      const r = jogar(forte, fraco, i);
      if (r.placar[0] > r.placar[1]) vitorias++;
    }
    expect(vitorias).toBeGreaterThan(110);
    expect(vitorias).toBeLessThan(195);
  });
});

describe('carreira', () => {
  it('salvar e carregar mantém o mesmo estado e o mesmo futuro', () => {
    const jogo = Jogo.novo(pacote, 11, 'Teste', modo('equilibrado'));
    jogo.escolherClube(jogo.estado.competicoes['nac-a'].clubes[0]);
    for (let i = 0; i < 3; i++) {
      const p = jogo.continuar();
      if (p.tipo === 'jogo') jogo.jogarDia();
    }
    const json = jogo.serializar();
    const copia = Jogo.carregar(json, pacote, modo('equilibrado'));
    expect(copia.serializar()).toBe(json);
    for (const j of [jogo, copia]) {
      for (let i = 0; i < 4; i++) {
        const p = j.continuar();
        if (p.tipo === 'jogo') j.jogarDia();
      }
    }
    expect(copia.serializar()).toBe(jogo.serializar());
  }, 60000);
});

describe('modos de jogo', () => {
  it('os quatro modos existem e o dinâmico é mais fácil que o realista', () => {
    expect(modos.map((m) => m.id)).toEqual(['casual', 'dinamico', 'equilibrado', 'realista']);
    const r = Jogo.novo(pacote, 5, 'R', modo('realista'));
    const d = Jogo.novo(pacote, 5, 'D', modo('dinamico'));
    const id = r.estado.competicoes['nac-b'].clubes[3];
    expect(d.estado.competicoes['nac-b'].clubes[3]).toBe(id);
    const saldoAntes = r.clube(id).financas.saldo;
    r.escolherClube(id);
    d.escolherClube(id);
    expect(r.clube(id).financas.saldo).toBe(saldoAntes);
    expect(d.clube(id).financas.saldo).toBeGreaterThan(0);
    expect(d.estado.gestor.confianca).toBeGreaterThan(r.estado.gestor.confianca);
    const livre = r.livres().sort((a, b) => overall(b) - overall(a))[0];
    const igual = d.estado.jogadores[livre.id];
    expect(d.demandaSalarial(igual, d.clube(id))).toBeLessThan(
      r.demandaSalarial(livre, r.clube(id)),
    );
  });

  it('save antigo sem modo carrega no modo padrão', () => {
    const jogo = Jogo.novo(pacote, 3, 'Velho', modo('realista'));
    const estado = JSON.parse(jogo.serializar());
    delete estado.modo;
    const c = Jogo.carregar(JSON.stringify(estado), pacote, modo('equilibrado'));
    expect(c.estado.modo.id).toBe('equilibrado');
  });
});

describe('partida ao vivo', () => {
  const mundo = () => {
    const j = Jogo.novo(pacote, 11, 'Teste', modo('equilibrado'));
    j.escolherClube(Object.keys(j.estado.clubes)[0]);
    return j;
  };

  const ateOJogo = (j: Jogo) => {
    for (let i = 0; i < 400; i++) {
      const p = j.continuar();
      if (p.tipo === 'jogo') return p.partida;
    }
    throw new Error('sem jogo');
  };

  it('jogar lance a lance, sem interferir e sem lado humano, dá o mesmo resultado da simulação direta', async () => {
    const { Motor, simularPartida } = await import('./motor-partidas/motor');
    const j = mundo();
    const [a, b] = Object.keys(j.estado.clubes);
    const ent = {
      mandante: j.entradaTime(a),
      visitante: j.entradaTime(b),
      semente: 77,
      registrarEventos: true,
    };
    const m = new Motor(ent);
    m.comecar();
    while (m.passo());
    expect(m.finalizar()).toEqual(simularPartida(ent));
  });

  it('só entra no mundo ao concluir, com trocas, gritos e pênaltis funcionando', () => {
    const j = mundo();
    const p = ateOJogo(j);
    const { viva, partida } = j.iniciarAoVivo('motivar')!;
    expect(partida.id).toBe(p.id);
    expect(partida.jogada).toBe(false);
    expect(partida.prelecao?.tom).toBe('motivar');
    expect(j.falar(partida, 'cobrar')).toBe(partida.prelecao);
    const lado = viva.meuLado!;
    viva.preparar(100);
    const s = viva.motor.situacao(lado);
    const sai = s.emCampo.find((x) => x.vaga.pos !== 'GOL')!.jogador.id;
    const entra = s.banco.find((x) => x.posicao !== 'GOL')!.id;
    expect(viva.motor.trocar(lado, sai, entra)).toBe(true);
    expect(viva.motor.situacao(lado).emCampo.some((x) => x.jogador.id === entra)).toBe(true);
    expect(viva.gritosAgora().filter((x) => x.recomendada)).toHaveLength(1);
    expect(viva.gritar('incentivar')?.texto).toBeTruthy();
    const r = viva.concluir();
    viva.concluir();
    expect(partida.jogada).toBe(true);
    expect(partida.placar).toEqual(r.placar);
    expect(j.continuar().tipo).toBeTruthy();
  });

  it('o grito perde o efeito depois de alguns minutos e o amistoso não muda a carreira', async () => {
    const { criarAmistoso } = await import('../aplicacao/partida-viva');
    const j = mundo();
    const ids = Object.keys(j.estado.clubes);
    const antes = j.serializar();
    const v = criarAmistoso(j, ids[2], ids[3], 0, 1);
    const g = v.motor as unknown as { gritos: unknown[] };
    v.gritar('incentivar');
    expect(g.gritos[0]).not.toBeNull();
    v.concluir();
    expect(g.gritos[0]).toBeNull();
    expect(j.serializar()).toBe(antes);
  });
});
