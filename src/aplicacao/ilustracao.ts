/** De quem fala um recado ou uma notícia: jogador, clubes, competição e o assunto, para a tela mostrar foto, escudo e etiqueta certos. */
import type { Clube, Jogador, Mensagem } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

export type Assunto = 'premio' | 'oferta' | 'emprestimo' | 'lesao' | 'conquista' | 'sorteio' | 'selecao' | 'diretoria' | 'conversa' | 'relatorio' | 'mercado' | 'dinheiro' | 'jogo' | 'recado';
export interface Ilustracao { jogador?: Jogador; clubes: Clube[]; competicaoId?: string; assunto: Assunto; valor?: string }
const REGRAS: [RegExp, Assunto][] = [
  [/empr[ée]st|emprestad/i, 'emprestimo'], [/^(proposta|oferta)|quer comprar|pagar a multa/i, 'oferta'], [/les[ãa]o|machucad|departamento médico/i, 'lesao'], [/campe[ãõ]|classificad|título|conquista|venceu a/i, 'conquista'], [/sorteio/i, 'sorteio'],
  [/convoca|seleç/i, 'selecao'], [/pedido|exig[êe]ncia|diretoria/i, 'diretoria'], [/relatório|evolu/i, 'relatorio'], [/premia|patroc|caixa|dívida|parcela|bônus|insolv/i, 'dinheiro'], [/contrat|sonda|de olho|na mira|acerta com|bastidores|troca o|janela|esfriou|vendid/i, 'mercado'],
];
const guardadas = new WeakMap<Mensagem, Ilustracao>(), letra = /[\p{L}\p{N}]/u;
/** O nome aparece inteiro no texto, e não no meio de outra palavra. */
const cita = (t: string, nome: string) => { if (nome.length < 3) return -1; const i = t.indexOf(nome); return i >= 0 && !letra.test(t[i - 1] ?? ' ') && !letra.test(t[i + nome.length] ?? ' ') ? i : -1; };

/** Clubes citados, na ordem em que aparecem. Nome maior ganha do menor que está dentro dele. */
export function clubesCitados(jogo: Jogo, t: string): Clube[] {
  const achados = Object.values(jogo.estado.clubes).map((c) => ({ c, i: cita(t, c.nomeCurto) })).filter((x) => x.i >= 0).sort((a, b) => b.c.nomeCurto.length - a.c.nomeCurto.length), usados: [number, number][] = [], l: typeof achados = [];
  for (const x of achados) { const f = x.i + x.c.nomeCurto.length; if (usados.some(([a, b]) => x.i < b && f > a)) continue; usados.push([x.i, f]); l.push(x); }
  return l.sort((a, b) => a.i - b.i).map((x) => x.c);
}
export function ilustrar(jogo: Jogo, m: Mensagem): Ilustracao {
  const pronta = guardadas.get(m); if (pronta) return pronta;
  const e = jogo.estado, meu = e.gestor.clubeId, a = m.acao, t = `${m.titulo}\n${m.texto}`, porId = (id?: string) => (id ? e.jogadores[id] ?? e.base?.find((j) => j.id === id) : undefined);
  const proposta = a?.tipo === 'propostaRecebida' ? jogo.mercado.propostaPorId(a.propostaId) : null;
  let jogador = porId(proposta?.jogadorId) ?? (a?.tipo === 'evento' ? porId(a.jogadorId) : undefined) ?? porId(m.sobreId) ?? porId(m.remetente?.jogadorId);
  const assunto: Assunto = m.sobreId ? 'premio' : a?.tipo === 'evento' ? 'conversa' : /clássico/i.test(m.titulo) ? 'jogo' : REGRAS.find(([r]) => r.test(m.titulo))?.[1] ?? (m.tipo === 'diretoria' ? 'diretoria' : 'recado');
  // o título manda; o texto só decide quando fala do nome completo
  if (!jogador) {
    const casa = meu ? [...jogo.elenco(meu), ...jogo.base(), ...jogo.negocios.emprestadosPorMim()] : [], recentes = [...(e.rumores ?? []).map((r) => r.jogadorId), ...(e.transferencias ?? []).slice(0, 120).map((x) => x.jogadorId)].map(porId).filter((j): j is Jogador => !!j);
    jogador = [...casa, ...recentes].filter((j) => cita(m.titulo, j.apelido) >= 0).sort((x, y) => y.apelido.length - x.apelido.length)[0] ?? (['mercado', 'oferta', 'emprestimo', 'lesao', 'selecao'].includes(assunto) ? [...casa, ...recentes].find((j) => j.nome.includes(' ') && t.includes(j.nome)) ?? Object.values(e.jogadores).find((j) => j.nome.includes(' ') && t.includes(j.nome)) : undefined);
  }
  let clubes = proposta ? [jogo.clube(proposta.clubeId)] : clubesCitados(jogo, m.titulo); if (!clubes.length && ['mercado', 'sorteio', 'oferta', 'emprestimo'].includes(assunto)) clubes = clubesCitados(jogo, m.texto);
  const outros = clubes.filter((c) => c.id !== meu); if (outros.length) clubes = outros;
  const competicaoId = [...Object.values(e.competicoes).map((c) => ({ id: c.continental?.copa ?? c.id, n: c.nomeCurto })), ...jogo.copas.regras().map((r) => ({ id: r.id, n: r.nomeCurto }))].filter((x) => cita(m.titulo, x.n) >= 0).sort((x, y) => y.n.length - x.n.length)[0]?.id;
  const r: Ilustracao = { jogador, clubes: clubes.slice(0, 2), competicaoId, assunto, valor: /R\$ [\d.,]+(?: (?:mil|mi|bi))?/.exec(m.texto)?.[0] }; guardadas.set(m, r); return r;
}
