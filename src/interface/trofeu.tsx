/** Taças: foto do pacote quando existe; sem ela, uma taça própria em 3D para cada tipo de competição. */
import type { Jogo } from '../aplicacao/jogo';
import type { Partida } from '../nucleo/entidades/tipos';
import { chaveLogo } from './logo-competicao';

type Forma = 'liga' | 'copa' | 'continental' | 'mundial' | 'estadual' | 'selecoes' | 'placa' | 'super';
type Metal = 'ouro' | 'prata' | 'bronze';
/** Taças em 3D feitas por ferramentas/trofeus: arte própria, usada quando o pacote não tem a foto. */
const ARTE = import.meta.glob<string>('./imagens/trofeus/*.png', { eager: true, query: '?url', import: 'default' });
export const arteDoTrofeu = (nome: string): string | undefined => ARTE[`./imagens/trofeus/${nome}.png`];

function tipoDe(jogo: Jogo, id: string): [Forma, Metal] {
  if (id.startsWith('sel-') && jogo.selecoes.regra(id)) return ['selecoes', id === 'sel-mundo' ? 'ouro' : 'prata'];
  if (id === 'mundial' || id === 'intercontinental') return ['mundial', 'ouro'];
  const c = jogo.estado.competicoes[id], r = jogo.copas.regra(id);
  if (c && !c.continental && !c.estadual && !c.grupo) return c.nivel === 1 ? ['liga', 'ouro'] : ['placa', c.nivel === 2 ? 'prata' : 'bronze'];
  if (r?.estadual || c?.estadual) return ['estadual', 'prata'];
  if (['lib', 'ucl', 'cafcl', 'afccl', 'ccc'].includes(id)) return ['continental', 'prata'];
  if (['sul', 'uel', 'uecl', 'cafcc', 'afc2'].includes(id)) return ['continental', 'bronze'];
  if (id === 'super-sul' || id === 'super-uefa' || id === 'super-caf') return ['super', 'ouro'];
  if (id.startsWith('super-')) return ['super', 'prata'];
  if (id === 'serie-d') return ['placa', 'bronze'];
  return ['copa', 'ouro'];
}

/** Jogo que entrega a taça. */
export const valeTaca = (p: Partida | null | undefined): boolean => /^(grande )?final$/i.test(p?.fase ?? '');

export function Trofeu({ jogo, id: bruto, tamanho = 72, classe = '' }: { jogo: Jogo; id: string; tamanho?: number; classe?: string }) {
  const id = chaveLogo(jogo, bruto), foto = jogo.pacote.trofeus?.[id], nome = jogo.copas.nome(bruto);
  if (foto) return <img className={`trofeu-img ${classe}`} src={`/dados/universos/${foto}`} alt={`Taça: ${nome}`} style={{ height: tamanho, maxWidth: tamanho * 0.95 }} draggable={false} />;
  const [forma, metal] = tipoDe(jogo, bruto), tipo = forma === 'selecoes' ? 'mundial' : forma, arte = arteDoTrofeu(`taca-${tipo}.${metal}`) ?? arteDoTrofeu('taca-copa.ouro');
  return <img className={`trofeu-img ${classe}`} src={arte} alt={`Taça: ${nome}`} style={{ height: tamanho, maxWidth: tamanho * 0.95, objectFit: 'contain' }} draggable={false} />;
}
