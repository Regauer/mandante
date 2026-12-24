import { describe, expect, it } from 'vitest';
import type { Mensagem } from '../nucleo/entidades/tipos';
import { conselhos, destinoMensagem } from './conselhos';
import { Jogo } from './jogo';
import pacote from '../../dados/universos/ficticio/universo.json';
import modos from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';

const m = (tipo: Mensagem['tipo'], titulo: string, extra: Partial<Mensagem> = {}): Mensagem => ({
  id: 'x',
  dia: 0,
  tipo,
  titulo,
  texto: '',
  lida: false,
  importante: false,
  ...extra,
});

describe('para onde vai cada recado', () => {
  it('oferta e negócio vão para Notícias; decisão e lesão para Notificações; relatório vira conselho', () => {
    expect(
      destinoMensagem(
        m('diretoria', 'Proposta do Rival por Zé', {
          acao: { tipo: 'propostaRecebida', propostaId: 'p' },
          importante: true,
        }),
      ),
    ).toBe('negocio');
    expect(destinoMensagem(m('sistema', 'Zé vendido'))).toBe('negocio');
    expect(
      destinoMensagem(m('diretoria', 'Rival quer pagar a multa de Zé', { importante: true })),
    ).toBe('negocio');
    expect(destinoMensagem(m('comissao', 'Lesão: Zé'))).toBe('importante');
    expect(destinoMensagem(m('diretoria', 'Folha acima do limite'))).toBe('importante');
    expect(destinoMensagem(m('comissao', 'Relatório do mês: evolução do elenco'))).toBe('conselho');
    expect(destinoMensagem(m('imprensa', 'Sorteio da copa', { importante: true }))).toBe('noticia');
  });

  it('aconselhar não muda a carreira', () => {
    const jogo = Jogo.novo(
      pacote as unknown as PacoteUniverso,
      5,
      'Teste',
      (modos as ModoJogo[])[0],
    );
    jogo.escolherClube(Object.keys(jogo.estado.clubes)[0]);
    const antes = jogo.serializar(),
      l = conselhos(jogo);
    expect(new Set(l.map((c) => c.id)).size).toBe(l.length);
    expect(jogo.serializar()).toBe(antes);
  });
});
