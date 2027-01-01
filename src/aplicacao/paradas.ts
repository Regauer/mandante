/** Em que o Continuar para. Cada recado importante cai num assunto, e o gestor escolhe quais assuntos param o tempo. */
import type { Mensagem } from '../nucleo/entidades/tipos';

export type AssuntoParada = 'ofertas' | 'contratos' | 'conversas' | 'campeonato' | 'janela' | 'selecao' | 'clube';
export const PARADAS: { id: AssuntoParada; nome: string; ajuda: string }[] = [
  { id: 'ofertas', nome: 'Oferta por jogador seu', ajuda: 'Compra, empréstimo e aviso de multa' },
  { id: 'contratos', nome: 'Contratos e empréstimos', ajuda: 'Fim de contrato, pré-contrato e opção de compra' },
  { id: 'conversas', nome: 'Conversas e acontecimentos', ajuda: 'Alguém precisa de uma resposta sua' },
  { id: 'campeonato', nome: 'Sorteios, vagas e classificação', ajuda: 'O que muda no seu caminho nos campeonatos' },
  { id: 'janela', nome: 'Janela de transferências', ajuda: 'Quando está para fechar' },
  { id: 'selecao', nome: 'Seleção', ajuda: 'Convite, convocação e fases' },
  { id: 'clube', nome: 'Diretoria, dinheiro e comissão', ajuda: 'Pedidos, contas e avisos do clube' },
];
/** Estes param sempre: ninguém pode perder. */
const SEMPRE = /^(Demitido|Falência|Último aviso financeiro|Fim da temporada|Temporada \d)/;

export function assuntoDaParada(m: Pick<Mensagem, 'titulo' | 'acao'>): AssuntoParada {
  const t = m.titulo;
  if (m.acao?.tipo === 'propostaRecebida' || /multa/i.test(t)) return 'ofertas';
  if (m.acao?.tipo === 'evento') return 'conversas';
  if (m.acao?.tipo === 'conviteSelecao' || /seleção|convocar|técnico de|Fim do ciclo|quer renovar/i.test(t)) return 'selecao';
  if (/contrato|assinar|assinou|empréstimo|opção de compra|se apresent|sem clube/i.test(t)) return 'contratos';
  if (/janela/i.test(t)) return 'janela';
  if (/^(Sorteio|Classificad|Eliminad|Vaga|Fora:|Passamos|Vamos para|CAMPE|Fim da linha)/i.test(t)) return 'campeonato';
  return 'clube';
}
export const devePararEm = (m: Mensagem, desligadas: readonly string[] | undefined) => m.importante && (SEMPRE.test(m.titulo) || !desligadas?.includes(assuntoDaParada(m)));
