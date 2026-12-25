/** Carreira salva: leva fotos, gerais e idades revistos no pacote de dados para os jogadores certos. */
import { overall } from '../nucleo/entidades/overall';
import type { EstadoJogo, Jogador, Posicao } from '../nucleo/entidades/tipos';
import { posicoesDeVerdade } from '../nucleo/desenvolvimento/aprendizado';
import { estimarPotencial, gerarJogador, recentrar, liderancaReal } from '../nucleo/gerador/jogador';
import { livresReais } from '../nucleo/gerador/universo';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import type { ClubeReal, JogadorReal, PacoteUniverso } from '../nucleo/gerador/pacote';

const limpo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
type Par = { r: JogadorReal; c: ClubeReal };

/** Liga cada jogador da carreira ao do pacote. Nome repetido só liga pelo clube ou pelo ano de nascimento; na dúvida, não liga. */
export function ligarAoPacote(estado: EstadoJogo, pacote: PacoteUniverso): Map<Jogador, JogadorReal> {
  const nomes = new Map<string, Par[]>(), por = new Map<Jogador, JogadorReal>(), usados = new Set<JogadorReal>();
  const semClube = { nomeCurto: '', jogadores: pacote.livres ?? [] } as unknown as ClubeReal; // quem está livre também tem foto
  for (const c of [...(pacote.clubesReais ?? []), semClube]) for (const r of c.jogadores ?? []) for (const n of new Set([r.nome, r.nomeAntigo ?? r.nome])) { const k = limpo(n); (nomes.get(k) ?? nomes.set(k, []).get(k)!).push({ r, c }); }
  const grupos = new Map<string, Jogador[]>();
  for (const j of Object.values(estado.jogadores)) { const k = limpo(j.nome); if (nomes.has(k)) (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(j); }
  const pais = (r: JogadorReal, c: ClubeReal) => r.nacionalidade ?? c.nacionalidade ?? pacote.nacionalidade, unico = <T>(l: T[]) => (l.length === 1 ? l[0] : null);
  const passos: ((j: Jogador, p: Par) => boolean)[] = [
    (j, p) => !!j.clubeId && limpo(estado.clubes[j.clubeId]?.nomeCurto ?? '') === limpo(p.c.nomeCurto) && Math.abs(j.anoNascimento - p.r.anoNascimento) <= 1,
    (j, p) => !!j.clubeId && limpo(estado.clubes[j.clubeId]?.nomeCurto ?? '') === limpo(p.c.nomeCurto) && (j.posicao === p.r.posicao || !!j.foto),
    (j, p) => pais(p.r, p.c) === j.nacionalidade && j.anoNascimento === p.r.anoNascimento && j.posicao === p.r.posicao,
  ];
  for (const [k, js] of grupos) for (const passo of passos) for (const j of js) {
    if (por.has(j)) continue;
    const p = unico(nomes.get(k)!.filter((x) => !usados.has(x.r) && passo(j, x)));
    if (p && !js.some((o) => o !== j && !por.has(o) && passo(o, p))) { por.set(j, p.r); usados.add(p.r); }
  }
  return por;
}

/** Revisão 4: quem está sem clube de verdade entra na lista de livres, e o fim de contrato dos outros times passa a ser o pesquisado. Seu elenco não muda. */
function semClubeEContratos(estado: EstadoJogo, pacote: PacoteUniverso, par: Map<Jogador, JogadorReal>) {
  const nomes = new Set(Object.values(estado.jogadores).map((j) => `${limpo(j.nome)}|${j.anoNascimento}`)), ctx = { rng: criarRng(derivarSemente(estado.semente, 'livres')), pacote, novoId: (p: string) => `${p}${++estado.proximoId}`, temporada: estado.temporada, larguraOlheiro: estado.modo.larguraOlheiro };
  const jaTem = (r: JogadorReal) => [r.nome, r.apelido].some((n) => nomes.has(`${limpo(n)}|${r.anoNascimento}`)); for (const j of livresReais(ctx, (pacote.livres ?? []).filter((r) => !jaTem(r)))) { j.ovrTemporada = Math.round(overall(j)); estado.jogadores[j.id] = j; }
  const clubeDe = new Map<JogadorReal, string>(); for (const c of pacote.clubesReais ?? []) for (const r of c.jogadores ?? []) clubeDe.set(r, limpo(c.nomeCurto));
  for (const [j, r] of par) if (r.contratoAte && j.contrato && j.clubeId && j.clubeId !== estado.gestor.clubeId && !j.emprestimo && limpo(estado.clubes[j.clubeId]?.nomeCurto ?? '') === clubeDe.get(r)) j.contrato.fim = Math.max(estado.temporada, r.contratoAte);
}
/** Revisão 6: jogadores de verdade que não estavam no pacote entram no clube deles, sem mexer em quem já está na carreira nem no seu elenco. */
function quemFaltava(estado: EstadoJogo, pacote: PacoteUniverso, par: Map<Jogador, JogadorReal>) {
  const ctx = { rng: criarRng(derivarSemente(estado.semente, 'faltavam')), pacote, novoId: (p: string) => `${p}${++estado.proximoId}`, temporada: estado.temporada, larguraOlheiro: estado.modo.larguraOlheiro }, ligados = new Set(par.values()), nomes = new Set(Object.values(estado.jogadores).map((j) => `${limpo(j.nome)}|${j.anoNascimento}`)), clubes = new Map(Object.values(estado.clubes).map((c) => [limpo(c.nomeCurto), c])), folha = new Map<string, number>();
  for (const c of pacote.clubesReais ?? []) { const clube = clubes.get(limpo(c.nomeCurto)); if (!clube || clube.id === estado.gestor.clubeId) continue; for (const r of c.jogadores ?? []) { if (r.revisto !== 6 || !r.completado || ligados.has(r) || nomes.has(`${limpo(r.nome)}|${r.anoNascimento}`)) continue; const j = gerarJogador(ctx, { posicao: r.posicao, alvo: r.nivel, idade: estado.temporada - r.anoNascimento, clubeId: clube.id, real: r }); posicoesDeVerdade(j); j.ovrTemporada = Math.round(overall(j)); if (r.foto) j.foto = r.foto; estado.jogadores[j.id] = j; } }
  for (const j of Object.values(estado.jogadores)) if (j.clubeId && j.contrato) folha.set(j.clubeId, (folha.get(j.clubeId) ?? 0) + j.contrato.salario);
  for (const c of Object.values(estado.clubes)) if (c.id !== estado.gestor.clubeId) c.financas.limiteFolha = Math.max(c.financas.limiteFolha, Math.round((folha.get(c.id) ?? 0) * 1.05));
}
export function atualizarDoPacote(estado: EstadoJogo, pacote: PacoteUniverso) {
  if (pacote.geo) for (const c of Object.values(estado.clubes)) { const g = pacote.geo[c.cidade]; if (g) c.lugar = g; }
  if (!pacote.clubesReais?.some((c) => c.jogadores?.some((j) => j.foto || pacote.revisao))) return;
  const renomeados = new Map(pacote.clubesReais.filter((c) => c.nomeCurtoAntigo).map((c) => [c.nomeCurtoAntigo!, c.nomeCurto])); if (renomeados.size) for (const c of Object.values(estado.clubes)) c.nomeCurto = renomeados.get(c.nomeCurto) ?? c.nomeCurto;
  const escudos = new Map(pacote.clubesReais.filter((c) => c.escudo).map((c) => [limpo(c.nomeCurto), c.escudo!]));
  for (const c of Object.values(estado.clubes)) c.escudo = escudos.get(limpo(c.nomeCurto)) ?? c.escudo; // também leva o escudo corrigido
  const par = ligarAoPacote(estado, pacote);
  const doPacote = new Set([...pacote.clubesReais.map((c) => c.jogadores ?? []), pacote.livres ?? []].flatMap((l) => l.flatMap((r) => [limpo(r.nome), limpo(r.nomeAntigo ?? r.nome)])));
  if (!pacote.desconhecido) for (const j of [...Object.values(estado.jogadores), ...(estado.base ?? [])]) if (!j.foto && !par.has(j) && !doPacote.has(limpo(j.nome))) j.inventado = true;
  // sem ligação segura, melhor nenhuma foto do que a de outra pessoa
  const comFotos = pacote.clubesReais.some((c) => c.jogadores?.some((j) => j.foto));
  for (const j of Object.values(estado.jogadores)) { const r = par.get(j), f = r?.foto; if (f) { j.foto = f; delete j.semFoto; } else { if (comFotos && (r || j.foto)) j.semFoto = true; delete j.foto; } if (r?.numero && !estado.historico.length) j.numero ??= r.numero; }
  const nova = pacote.revisao ?? 0, tinha = estado.revisaoPacote ?? 0; if (nova <= tinha) return;
  // posições pesquisadas valem em qualquer temporada; o que o jogador aprendeu na carreira fica
  if (tinha < 7) for (const [j, r] of par) { if (!r.secundarias || j.posicao === 'GOL') continue; for (const [p, v] of Object.entries(r.secundarias) as [Posicao, number][]) if (p !== j.posicao) j.secundarias[p] = Math.max(j.secundarias[p] ?? 0, v); posicoesDeVerdade(j); }
  estado.revisaoPacote = nova; if (estado.historico.length) return; // depois da primeira temporada, cada carreira segue a própria história
  if (tinha < 4) semClubeEContratos(estado, pacote, par);
  for (const [j, r] of par) j.atr.lideranca = liderancaReal(r, estado.temporada);
  if (tinha >= 2) { // só alguns níveis foram corrigidos: soma a diferença e respeita o que o jogador já evoluiu na carreira
    for (const [j, r] of par) { if (!r.revisto || r.revisto <= tinha || r.nivelSemConferir === undefined) continue; const antes = Math.round(overall(j)); recentrar(j.atr, j.posicao, antes + r.nivel - r.nivelSemConferir); const soma = Math.round(overall(j)) - antes; if (j.ovrTemporada !== undefined) j.ovrTemporada += soma; if (j.ovrMesAntes !== undefined) j.ovrMesAntes += soma;
      // teto revisto para cima (as joias de 2026) também chega à carreira; para baixo, vale o que ela já tem
      const pot = Math.max(j.ocultos.potencial, r.potencial ?? 0, Math.round(overall(j))); if (pot > j.ocultos.potencial) { if (j.potBase !== undefined) j.potBase += pot - j.ocultos.potencial; j.ocultos.potencial = pot; j.potEstimado = estimarPotencial(criarRng(derivarSemente(estado.semente, 'teto', j.id)), j, estado.temporada, estado.modo.larguraOlheiro); }
    }
    if (tinha < 6) quemFaltava(estado, pacote, par); return;
  }
  const rng = criarRng(derivarSemente(estado.semente, 'pacote', nova)), larguraOlheiro = estado.modo.larguraOlheiro;
  for (const [j, r] of par) {
    if (r.nome !== j.nome) { j.nome = r.nome; j.apelido = r.apelido; }
    j.anoNascimento = r.anoNascimento; const antes = Math.round(overall(j));
    if (r.nivel > antes) { recentrar(j.atr, j.posicao, r.nivel); const soma = Math.round(overall(j)) - antes; if (j.ovrTemporada !== undefined) j.ovrTemporada += soma; if (j.ovrMesAntes !== undefined) j.ovrMesAntes += soma; }
    const pot = Math.max(j.ocultos.potencial, r.potencial ?? 0, Math.round(overall(j)));
    if (pot > j.ocultos.potencial) { if (j.potBase !== undefined) j.potBase += pot - j.ocultos.potencial; j.ocultos.potencial = pot; j.potEstimado = estimarPotencial(rng, j, estado.temporada, larguraOlheiro); }
  }
  // quem entrou no pacote depois que a carreira começou
  const ctx = { rng, pacote, novoId: (p: string) => `${p}${++estado.proximoId}`, temporada: estado.temporada, larguraOlheiro }, ligados = new Set(par.values()), nomes = new Set(Object.values(estado.jogadores).map((j) => `${limpo(j.nome)}|${j.anoNascimento}`)), clubes = new Map(Object.values(estado.clubes).map((c) => [limpo(c.nomeCurto), c]));
  for (const c of pacote.clubesReais) for (const r of c.jogadores ?? []) {
    const clube = clubes.get(limpo(c.nomeCurto)); if (!r.completado || !clube || ligados.has(r) || nomes.has(`${limpo(r.nome)}|${r.anoNascimento}`)) continue;
    const j = gerarJogador(ctx, { posicao: r.posicao, alvo: r.nivel, idade: estado.temporada - r.anoNascimento, clubeId: clube.id, real: r }); posicoesDeVerdade(j); j.ovrTemporada = Math.round(overall(j)); estado.jogadores[j.id] = j;
  }
  // quem chegou não pode estourar o teto da folha sozinho
  const folha = new Map<string, number>(); for (const j of Object.values(estado.jogadores)) if (j.clubeId && j.contrato) folha.set(j.clubeId, (folha.get(j.clubeId) ?? 0) + j.contrato.salario);
  for (const c of Object.values(estado.clubes)) c.financas.limiteFolha = Math.max(c.financas.limiteFolha, Math.round((folha.get(c.id) ?? 0) * 1.05));
}
