/** De quem fala um recado ou uma notícia: jogador, clubes, competição e o assunto, para a tela mostrar foto, escudo e etiqueta certos. */
import type { Clube, Jogador, Mensagem } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';
import { TORNEIOS } from './selecoes';

export type Assunto = 'premio' | 'oferta' | 'emprestimo' | 'lesao' | 'conquista' | 'sorteio' | 'selecao' | 'diretoria' | 'conversa' | 'relatorio' | 'mercado' | 'dinheiro' | 'jogo' | 'recado';
export interface Ilustracao { jogador?: Jogador; clubes: Clube[]; competicaoId?: string; assunto: Assunto; valor?: string }
const REGRAS: [RegExp, Assunto][] = [
  [/empr[ée]st|emprestad/i, 'emprestimo'], [/^(proposta|oferta)|quer comprar|pagar a multa/i, 'oferta'], [/les[ãa]o|machucad|departamento médico/i, 'lesao'], [/campe[ãõ]|classificad|título|conquista|venceu a/i, 'conquista'], [/sorteio/i, 'sorteio'],
  [/convoca|seleç/i, 'selecao'], [/pedido|exig[êe]ncia|diretoria/i, 'diretoria'], [/relatório|evolu/i, 'relatorio'], [/premia|patroc|caixa|dívida|parcela|bônus|insolv/i, 'dinheiro'], [/^Mercado: |contrat|sonda|de olho|na mira|acerta com|bastidores|troca o|janela|esfriou|vendid/i, 'mercado'],
];
const guardadas = new WeakMap<Mensagem, Ilustracao>(), letra = /[\p{L}\p{N}]/u;
/** O nome aparece inteiro no texto, e não no meio de outra palavra. */
const cita = (t: string, nome: string) => { if (nome.length < 3) return -1; const i = t.indexOf(nome); return i >= 0 && !letra.test(t[i - 1] ?? ' ') && !letra.test(t[i + nome.length] ?? ' ') ? i : -1; };

const competicoes = new WeakMap<Jogo, { chave: string; l: string[] }>();
function nomesDeCompeticoes(jogo: Jogo): string[] {
  const chave = `${jogo.estado.temporada}:${Object.keys(jogo.estado.copas ?? {}).length}`, ja = competicoes.get(jogo); if (ja?.chave === chave) return ja.l;
  const clubes = new Set(Object.values(jogo.estado.clubes).flatMap((c) => [c.nome, c.nomeCurto])), l = [...new Set([...TORNEIOS.flatMap((r) => [jogo.selecoes.nome(r.id), r.nome, r.curto]), 'América do Sul', ...jogo.copas.regras().flatMap((r) => [r.nome, r.nomeCurto]), ...Object.values(jogo.estado.competicoes).flatMap((c) => [c.nome, c.nomeCurto])].flatMap((n) => [n, n.toUpperCase()]))].filter((n) => n.length > 3 && !clubes.has(n)).sort((a, b) => b.length - a.length);
  competicoes.set(jogo, { chave, l }); return l;
}
/** Clubes citados, na ordem em que aparecem. Nome maior ganha do menor que está dentro dele. */
export function clubesCitados(jogo: Jogo, inteiro: string): Clube[] {
  // "Eliminados da Copa do Brasil" não fala do clube chamado Brasil: o que está dentro do nome da competição não conta (o contrário vale: um clube pode ter Carioca no nome)
  const t = inteiro, comps: [number, number][] = []; for (const n of nomesDeCompeticoes(jogo)) for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) comps.push([i, i + n.length]);
  const onde = (n: string) => { for (let i = cita(t, n), de = 0; i >= 0; ) { const p = de + i, f = p + n.length; if (!comps.some(([a, b]) => a <= p && b >= f && b - a > n.length)) return p; de = f; i = cita(t.slice(de), n); } return -1; };
  // o nome completo conta antes: um clube "de Porto Claro" não é o Porto
  const achados = Object.values(jogo.estado.clubes).flatMap((c) => [...new Set([c.nome, c.nomeCurto])].map((n) => ({ c, n, i: onde(n) }))).filter((x) => x.i >= 0).sort((a, b) => b.n.length - a.n.length), usados: [number, number][] = [], l: typeof achados = [];
  for (const x of achados) { const f = x.i + x.n.length; if (usados.some(([a, b]) => x.i < b && f > a)) continue; usados.push([x.i, f]); if (!l.some((y) => y.c === x.c)) l.push(x); }
  return l.sort((a, b) => a.i - b.i).map((x) => x.c);
}
/** Recado de seleção: as seleções citadas, com o escudo delas. Copa de clubes ("Mundial de Clubes") não conta. */
export function selecoesCitadas(jogo: Jogo, m: Mensagem, assunto: Assunto): Clube[] {
  const st = jogo.estado.selecoes; if (!st) return [];
  let t = `${m.titulo}\n${m.texto}`; for (const n of jogo.copas.regras().flatMap((x) => [x.nome, x.nomeCurto]).sort((a, b) => b.length - a.length)) t = t.split(n).join('#');
  if (assunto !== 'selecao' && !/seleç|federação|convoca/i.test(t) && !TORNEIOS.some((x) => [jogo.selecoes.nome(x.id), jogo.selecoes.nome(x.id, true), x.nome, x.curto].some((n) => cita(t, n) >= 0))) return [];
  const em = (s: string) => Object.values(st.times).map((x) => ({ x, i: cita(s, x.nome) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.x as Clube);
  const titulo = em(m.titulo); return titulo.length || assunto === 'selecao' ? titulo : em(m.texto).slice(0, 1);
}
/** Clube com nome de país (Brasil, Andorra): só é ele quando há jogo ou negócio que prove. "O melhor do Brasil" fala do país. */
function clubeMesmo(jogo: Jogo, c: Clube, m: Mensagem, todos: Clube[], jogador?: Jogador): boolean {
  const e = jogo.estado, meu = e.gestor.clubeId; if (c.id === meu || !e.selecoes || !Object.values(e.selecoes.times).some((x) => x.nome === c.nomeCurto || x.nome === c.nome)) return true;
  if (c.nome !== c.nomeCurto && cita(`${m.titulo}\n${m.texto}`, c.nome) >= 0) return true;
  if (jogador && (jogador.clubeId === c.id || (e.transferencias ?? []).some((x) => x.jogadorId === jogador.id && (x.paraId === c.id || x.deId === c.id)))) return true;
  const com = new Set([meu, ...todos.map((x) => x.id)].filter((x) => x && x !== c.id));
  return e.partidas.some((p) => Math.abs(p.dia - m.dia) <= 15 && ((p.mandanteId === c.id && com.has(p.visitanteId)) || (p.visitanteId === c.id && com.has(p.mandanteId))));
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
  const paises = proposta ? [] : selecoesCitadas(jogo, m, a?.tipo === 'conviteSelecao' ? 'selecao' : assunto);
  if (paises.length || assunto === 'selecao' || a?.tipo === 'conviteSelecao') clubes = paises; else if (!proposta) clubes = clubes.filter((c, _, l) => clubeMesmo(jogo, c, m, l, jogador));
  const outros = clubes.filter((c) => c.id !== meu); if (outros.length) clubes = outros;
  const competicaoId = [...Object.values(e.competicoes).map((c) => ({ id: c.continental?.copa ?? c.id, n: c.nomeCurto })), ...jogo.copas.regras().map((r) => ({ id: r.id, n: r.nomeCurto }))].filter((x) => cita(m.titulo, x.n) >= 0).sort((x, y) => y.n.length - x.n.length)[0]?.id;
  const r: Ilustracao = { jogador, clubes: clubes.slice(0, 2), competicaoId, assunto, valor: /R\$ [\d.,]+(?: (?:mil|mi|bi))?/.exec(m.texto)?.[0] }; guardadas.set(m, r); return r;
}
