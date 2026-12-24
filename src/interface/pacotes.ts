/** Pacotes de universo (dados/universos/<id>/universo.json), lidos só quando fazem falta, e os modos de jogo prontos. */
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { ClubeReal, PacoteUniverso } from '../nucleo/gerador/pacote';

export const MODOS = modosJson as ModoJogo[];
export const MODO_PADRAO = MODOS.find((m) => m.id === 'equilibrado') ?? MODOS[0];

const ARQUIVOS = import.meta.glob('../../dados/universos/*/universo.json', {
  import: 'default',
}) as Record<string, () => Promise<PacoteUniverso>>;

const ROTULOS: Record<string, string> = {
  real: 'Clubes e jogadores reais',
  inventado: 'Mundo inventado',
  ficticio: 'Só clubes brasileiros fictícios',
};

const ORDEM = Object.keys(ROTULOS);
const lugar = (id: string) => (ORDEM.includes(id) ? ORDEM.indexOf(id) : ORDEM.length);

const LISTA = Object.entries(ARQUIVOS)
  .map(([caminho, ler]) => ({ id: caminho.split('/').at(-2)!, ler }))
  .sort((a, b) => lugar(a.id) - lugar(b.id));

export const PACOTES = LISTA.map(({ id }) => ({ id, nome: ROTULOS[id] ?? id }));
export const PACOTE_PRINCIPAL = PACOTES[0].id;

const lidos = new Map<string, Promise<PacoteUniverso>>();

/** Pacote já na memória ou lido agora. Um id que não existe mais cai no principal. */
export function carregarPacote(id: string): Promise<PacoteUniverso> {
  const p = LISTA.find((x) => x.id === id) ?? LISTA[0];
  let lido = lidos.get(p.id);
  if (!lido) lidos.set(p.id, (lido = p.ler()));
  return lido;
}

export async function acharClube(nome: string): Promise<ClubeReal | null> {
  for (const { id } of PACOTES) {
    const c = (await carregarPacote(id)).clubesReais?.find((x) => x.nome === nome);
    if (c) return c;
  }
  return null;
}
