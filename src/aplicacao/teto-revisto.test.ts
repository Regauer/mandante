import { expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { escalar } from '../nucleo/entidades/escala';
import { overall } from '../nucleo/entidades/overall';
import { Jogo } from './jogo';

it('nível e teto revistos no pacote chegam uma vez à carreira salva, sem apagar a evolução', () => {
  const base = { ...structuredClone(universo), competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA'), revisao: 3 } as unknown as PacoteUniverso, modo = modos[2] as unknown as ModoJogo;
  const j = Jogo.novo(base, 7, 'Teste', modo); j.escolherClube(j.ligas()[0].clubes[2]); j.estado.revisaoPacote = 3; const c = base.clubesReais!.find((x) => x.competicao === 'nac-b' && x.jogadores.length > 15)!, r = c.jogadores.find((x) => x.potencial! < 75 && x.potencial! > x.nivel)!;
  const antes = Object.values(j.estado.jogadores).find((x) => x.nome === r.nome && x.anoNascimento === r.anoNascimento)!, o = Math.round(overall(antes)), id = antes.id, txt = j.serializar();
  Object.assign(r, { nivelSemConferir: r.nivel, nivel: r.nivel + 4, potencial: 84, revisto: 5 }); base.revisao = 5;
  const k = Jogo.carregar(txt, base, modo), x = k.estado.jogadores[id]; expect(Math.abs(overall(x) - o - (escalar(r.nivel) - escalar(r.nivel - 4)))).toBeLessThanOrEqual(1.6); expect(x.ocultos.potencial).toBe(84); expect(k.estado.revisaoPacote).toBe(5);
  const de = Jogo.carregar(k.serializar(), base, modo).estado.jogadores[id]; expect(Math.round(overall(de))).toBe(Math.round(overall(x)));
});
