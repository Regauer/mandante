import { expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Mensagem } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { ilustrar } from './ilustracao';
import { Jogo } from './jogo';

const novo = (selecoes: PacoteUniverso['selecoes'] = {}) => { const j = Jogo.novo({ ...(universo as unknown as PacoteUniverso), selecoes }, 4, 'T', modos[2] as unknown as ModoJogo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[3]); return j; };
const recado = (titulo: string, texto = '', tipo: Mensagem['tipo'] = 'imprensa') => ({ id: titulo, dia: 1, tipo, titulo, texto, lida: false }) as unknown as Mensagem;

it('a seleção joga do jeito medido na vida real; sem medida, os jeitos variam de uma para outra', () => {
  const j = novo({ Espanha: { jeito: { formacoes: [['4-2-3-1', 6]], tatica: { estilo: 'posse', pressao: 'alta', plano: { saida: 'curta', perdeu: 'apertar' } }, nome: 'gosta da posse de bola' } } }), st = j.estado.selecoes ?? (j.selecoes.ranking(), j.estado.selecoes!), id = (n: string) => Object.values(st.times).find((t) => t.nacao === n)!.id;
  const e = j.tecnico.perfil(id('Espanha')); expect(e.real).toBe(true); expect(e.tatica.plano?.saida).toBe('curta'); expect(j.tecnico.base(id('Espanha')).formacao).toBe('4-2-3-1');
  const nomes = new Set(Object.keys(st.times).map((x) => j.tecnico.perfil(x).nome)); expect(nomes.size).toBeGreaterThanOrEqual(10);
});
it('"Brasil" em recado de seleção mostra a seleção, e nunca o clube de mesmo nome sem jogo que prove', () => {
  const j = novo(); j.selecoes.ranking(); const c = j.clube(j.ligas().find((x) => x.id === 'nac-b')!.clubes[0]); c.nome = 'Brasil (RS)'; c.nomeCurto = 'Brasil';
  const s = ilustrar(j, recado(`Sorteio: ${j.selecoes.nome('sel-mundo', true)} 2030`, 'Brasil caiu no Grupo K, com Marrocos e Uzbequistão.')); expect(s.clubes.map((x) => x.id)).toEqual([Object.values(j.estado.selecoes!.times).find((t) => t.nacao === 'Brasil')!.id]);
  expect(ilustrar(j, recado('Conquista desbloqueada: O melhor do Brasil', 'Tenha o craque do campeonato no seu elenco.')).clubes).toEqual([]);
  const p = j.estado.partidas.find((x) => x.mandanteId === c.id)!; const o = j.clube(p.visitanteId); const r = ilustrar(j, { ...recado(`${o.nomeCurto} x Brasil`), dia: p.dia }); expect(r.clubes).toContain(c);
});
