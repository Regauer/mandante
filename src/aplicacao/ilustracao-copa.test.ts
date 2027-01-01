import { expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { clubesCitados } from './ilustracao';
import { Jogo } from './jogo';

it('nome de competição não vira escudo de clube', () => {
  const j = Jogo.novo({ ...(pacoteJson as unknown as PacoteUniverso), nomesCompeticoes: { 'copa-br': ['Copa do Brasil', 'Copa do Brasil'] } }, 3, 'T', (modosJson as ModoJogo[])[1]), [a, b] = j.ligas()[0].clubes.map((id) => j.clube(id)); a.nomeCurto = 'Brasil'; a.nome = 'Esportivo Brasil';
  expect(clubesCitados(j, 'Eliminados da Copa do Brasil')).toEqual([]); expect(clubesCitados(j, `Copa do Brasil: Brasil x ${b.nomeCurto}`)).toEqual([a, b]);
});
