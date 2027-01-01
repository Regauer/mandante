/** Copas em mata-mata: sorteio das fases, pênaltis, prêmios e campeão. */
import copasJson from '../../dados/copas.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import formatosJson from '../../dados/formatos-copas.json';
import supercopasJson from '../../dados/supercopas.json';
import { disputaPenaltis, separarPrimeiraFase, sortearConfrontos, type FormatoCopa, type RegraCopa, type Supercopa } from '../nucleo/competicoes/copa';
import { naTemporada, noDiaDaSemana } from '../nucleo/competicoes/liga';
import type { Clube, Competicao, EstadoCopa, Partida } from '../nucleo/entidades/tipos';
import { diaDe, formatarDataCurta, partes } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';

const FORMATOS = formatosJson as unknown as { padrao: FormatoCopa; estadual: FormatoCopa; copas: Record<string, FormatoCopa> };
const comoCopa = (s: Supercopa): RegraCopa => ({ id: s.id, nome: s.nome, nomeCurto: s.nomeCurto, entramDireto: 0, pais: s.pais, supercopa: s, semSorteio: true, premioCampeao: s.premio, fases: [...(s.times === 4 ? [{ nome: 'Semifinal', data: s.data.dia > 5 ? { mes: s.data.mes, dia: s.data.dia - 4 } : { mes: 1, dia: 27 }, premio: Math.round(s.premio / 5) }] : []), { nome: 'Final', data: s.data, premio: 0 }] });
export const REGRAS_COPAS: RegraCopa[] = [...(copasJson.copas as RegraCopa[]), ...(supercopasJson.copas as unknown as Supercopa[]).map(comoCopa)];

/** "na final", "nas oitavas de final". */
const naFase = (nome: string) => `${/^(oitavas|quartas)/i.test(nome) ? 'nas' : 'na'} ${nome.replace(/^[A-ZÀ-Ú]/, (l) => l.toLowerCase())}`;

/** Dias até o jogo mais próximo da lista, sem contar o próprio, com um máximo. */
const menorDistancia = (l: Partida[], menos: Partida, d: number, maximo: number): number => { let m = maximo; for (const x of l) if (x !== menos) { const k = Math.abs(x.dia - d); if (k < m) m = k; } return m; };

export class Copas {
  constructor(private jogo: Jogo) {}
  private fixas?: RegraCopa[];
  private get e() { return this.jogo.estado; }

  /** Regras fixas (dados/copas.json) e as que vieram do pacote (mata-mata dos estaduais). */
  regras(): RegraCopa[] {
    this.fixas ??= REGRAS_COPAS.map((r) => ({ ...r, nome: this.jogo.nomeCopa(r.id), nomeCurto: this.jogo.nomeCopa(r.id, true) }));
    return [...this.fixas, ...((this.e.regrasCopas ?? []) as RegraCopa[])];
  }

  regra(id: string) { return this.regras().find((r) => r.id === id) ?? null; }

  /** Cria as copas da temporada (chamado junto com o calendário). */
  iniciar() {
    this.e.copas = {};
    for (const r of this.regras()) {
      if (r.gatilho === 'grupos') continue;
      if (r.supercopa) { const l = this.daSupercopa(r.supercopa); if (l.length === r.supercopa.times) this.abrir(r, l); continue; }
      const pelosEstaduais = r.vagasEstaduais && this.e.vagasCopaBrasil?.temporada === this.e.temporada ? this.e.vagasCopaBrasil.clubes : null;
      if (pelosEstaduais) { this.abrir(r, this.jogo.ordemCopaBrasil(r.pais ?? 'BRA', pelosEstaduais)); continue; }
      if (r.vagasEstaduais && this.jogo.pacote.estaduais?.length) { this.abrir(r, this.jogo.ordemCopaBrasil(r.pais ?? 'BRA', {})); continue; } // primeira temporada: a primeira divisão também entra só na segunda fase
      const ordenados = Object.values(this.e.clubes)
        .filter((c) => (this.e.competicoes[c.divisaoId]?.nivel ?? 99) <= (r.nivelMaximo ?? 99))
        .filter((c) => !r.pais || (this.e.competicoes[c.divisaoId]?.pais ?? 'BRA') === r.pais)
        .sort((a, b) => b.reputacao - a.reputacao).map((c) => c.id);
      if (r.preliminar && ordenados.length < 8) continue;
      this.abrir(r, ordenados);
    }
  }

  /** Quem joga a supercopa: campeões do ano que passou e, na falta de um deles, o vice da liga. */
  private daSupercopa(s: Supercopa): string[] {
    const h = this.e.historico.find((x) => x.temporada === this.e.temporada - 1), antes = this.e.historico.length ? undefined : this.jogo.pacote.campeoesAnteriores;
    const campeao = (id?: string | null) => (id ? h?.campeoes[id] ?? (antes?.[id] ? Object.values(this.e.clubes).find((c) => c.nomeCurto === antes[id])?.id : undefined) : undefined);
    if (s.de) { const l = s.de.map(campeao); return l[0] && l[1] && l[0] !== l[1] && l.every((x) => this.e.clubes[x!]) ? (l as string[]) : []; }
    const liga = this.e.competicoes[s.liga!]; if (!liga) return [];
    const tabela = h?.tabelasFinais[s.liga!] ?? [...liga.clubes].sort((a, b) => this.jogo.clube(b).reputacao - this.jogo.clube(a).reputacao), dono = campeao(s.liga) ?? tabela[0], resto = tabela.filter((x) => x !== dono);
    const l = [dono, campeao(s.copa) ?? resto[0], ...(s.times === 4 ? [resto[0], h?.vices?.[s.copa ?? '']] : [])], unicos = [...new Set([...l, ...resto])].filter((x): x is string => !!x && !!this.e.clubes[x]); return unicos.slice(0, s.times);
  }

  /** Quais fases da copa são em ida e volta e quais são em campo neutro. */
  formato(id: string): FormatoCopa {
    const s = this.regra(id)?.supercopa; if (s) return { duas: s.duas ? ['Final'] : [], neutro: s.neutro ? ['Semifinal', 'Final'] : s.times === 4 ? ['Semifinal', 'Final'] : [] };
    return FORMATOS.copas[id] ?? (id.endsWith('-mm') ? FORMATOS.estadual : FORMATOS.padrao);
  }
  neutro(p: Partida): boolean { return !!p.fase && !!this.e.copas?.[p.competicaoId] && this.formato(p.competicaoId).neutro.includes(p.fase); }
  private sedesDoAno = new Map<string, { nome: string; lugares: number }>();
  /** Estádio de um jogo em campo neutro: o do pacote ou o maior do país (ou do continente) que não seja de nenhum dos dois. */
  sede(p: Partida): { nome: string; lugares: number } {
    const f = this.sedeDoAno(p.competicaoId, [p.mandanteId, p.visitanteId]); if (f) return f;
    const k = `${p.id}`, ja = this.sedesDoAno.get(k); if (ja) return ja;
    const r = this.regra(p.competicaoId), casa = this.jogo.clube(p.mandanteId), pais = r?.pais ?? (r?.estadual ? 'BRA' : null), conf = this.jogo.confedDa(this.e.competicoes[casa.divisaoId]);
    const uf = r?.estadual ? this.e.competicoes[r.grupos?.prefixo ?? '']?.clubes : null, serve = (c: Clube) => c.id !== p.mandanteId && c.id !== p.visitanteId && (uf ? uf.includes(c.id) : pais ? this.jogo.paisDo(c.id) === pais : r?.supercopa || r?.continental ? this.jogo.confedDa(this.e.competicoes[c.divisaoId]) === conf : true);
    const m = Object.values(this.e.clubes).filter(serve).sort((a, b) => b.estadio.capacidade - a.estadio.capacidade)[0] ?? casa, s = { nome: m.estadio.nome, lugares: m.estadio.capacidade }; this.sedesDoAno.set(k, s); return s;
  }
  /** Sede da final neste ano: a anunciada, a de sempre ou a da vez no rodízio (nunca a casa de um finalista). */
  sedeDoAno(id: string, finalistas: string[] = []): { nome: string; lugares: number } | null {
    const P = this.jogo.pacote, ano = this.e.temporada, limpo = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z ]/g, '').toLowerCase(), casas = finalistas.map((c) => limpo(this.jogo.clube(c).estadio.original ?? this.jogo.clube(c).estadio.nome)), dele = (s: [string, number]) => casas.some((c) => c.length > 4 && c.includes(limpo(s[0].split(',')[0])));
    const l = P.sedesPossiveis?.[id], f = P.sedesPorAno?.[id]?.[ano] ?? P.sedes?.[id] ?? (l ? [...l.slice((ano + id.length) % l.length), ...l.slice(0, (ano + id.length) % l.length)].find((s) => !dele(s)) ?? l[0] : undefined); return f ? { nome: f[0], lugares: f[1] } : null;
  }
  /** Nome do estádio do jogo, na casa de um dos dois ou em campo neutro. */
  estadio(p: Partida): string { return this.neutro(p) ? this.sede(p).nome : this.jogo.clube(p.mandanteId).estadio.nome; }
  private achar(id?: string) { return id ? this.e.partidas.find((x) => x.id === id) : undefined; }
  /** Gols do jogo de ida vistos por quem é mandante e visitante agora. */
  daIda(p: Partida): [number, number] | null { const i = this.achar(p.ida); return i?.placar ? (i.mandanteId === p.visitanteId ? [i.placar[1], i.placar[0]] : [...i.placar]) : null; }
  /** O que o outro jogo do confronto diz: placar da ida ou data da volta. */
  contexto(p: Partida): string | null {
    if (p.jogoDeIda) { const v = this.e.partidas.find((x) => x.ida === p.id); return v ? `Jogo de ida. A volta é em ${formatarDataCurta(v.dia)}` : 'Jogo de ida'; }
    const i = this.achar(p.ida); return i?.placar ? `Na ida: ${this.jogo.clube(i.mandanteId).nomeCurto} ${i.placar[0]} a ${i.placar[1]} ${this.jogo.clube(i.visitanteId).nomeCurto}` : i ? 'Jogo de volta' : null;
  }

  /** Supercopas da temporada e seus jogos: primeiro a do clube do gestor, depois as maiores. */
  supercopas(): { copa: EstadoCopa; jogos: Partida[] }[] {
    const meu = this.e.gestor.clubeId, l = this.regras().filter((r) => r.supercopa && this.e.copas?.[r.id]), por = new Map<string, Partida[]>(l.map((r) => [r.id, []])); if (!l.length) return [];
    for (const p of this.e.partidas) por.get(p.competicaoId)?.push(p);
    const peso = (r: RegraCopa) => (por.get(r.id)!.some((p) => p.mandanteId === meu || p.visitanteId === meu) ? 1e9 : 0) + r.supercopa!.premio;
    return l.sort((a, b) => peso(b) - peso(a)).map((r) => ({ copa: this.e.copas![r.id], jogos: por.get(r.id)! }));
  }

  /** Quantos clubes cabem na copa. */
  lugares(id: string): number { const r = this.regra(id); if (r?.participantes && this.e.copas?.[id]?.entradaDosDiretos) return r.participantes; const c = this.e.copas?.[id], f = c?.fases[c.faseInicial ?? 0] ?? c?.fases[0]; return c && f ? c.diretos.length + f.partidas.length * 2 : 0; }
  /** Abre uma copa criada durante a temporada (Mundial, Intercontinental). */
  abrirAgora(r: RegraCopa, ordenados: string[]) { this.e.copas = this.e.copas ?? {}; this.abrir(r, ordenados); }

  /** Abre a copa com os participantes dados. Ajusta a fase inicial para fechar o chaveamento em potência de 2. */
  private abrir(r: RegraCopa, ordenados: string[]) {
    const L = r.fases.length;
    const pot2 = (n: number) => n > 0 && (n & (n - 1)) === 0;
    if (r.preliminar) {
      let alvo = 1; while (alvo * 2 <= Math.min(ordenados.length, 2 ** (L - 1))) alvo *= 2;
      const inicio = L - 1 - Math.log2(alvo), lista = ordenados.slice(0, alvo * 2), sobra = lista.length - alvo;
      if (sobra > 0) {
        const diretos = lista.slice(0, alvo - sobra), copa: EstadoCopa = { id: r.id, nome: r.nome, temporada: this.e.temporada, faseAtual: inicio, faseInicial: inicio, diretos, vivos: [...lista], fases: [] };
        this.e.copas![r.id] = copa; this.criarFase(copa, r, inicio, lista.slice(diretos.length)); return;
      }
    }
    if (r.acesso?.playoff) { const copa: EstadoCopa = { id: r.id, nome: r.nome, temporada: this.e.temporada, faseAtual: 0, diretos: [], vivos: [...ordenados], fases: [] }; this.e.copas![r.id] = copa; this.criarFase(copa, r, 0, ordenados); return; }
    if (r.diretosNaFase && r.participantes && ordenados.length >= r.participantes) {
      const lista = ordenados.slice(0, r.participantes), copa: EstadoCopa = { id: r.id, nome: r.nome, temporada: this.e.temporada, faseAtual: 0, entradaDosDiretos: r.diretosNaFase, diretos: lista.slice(0, r.entramDireto), vivos: [...lista], fases: [] };
      this.e.copas![r.id] = copa; this.criarFase(copa, r, 0, lista.slice(r.entramDireto)); return;
    }
    const { diretos, jogam } = separarPrimeiraFase(ordenados, r.entramDireto);
    if (r.entramDireto > 0 && pot2(jogam.length / 2 + diretos.length) && jogam.length / 2 + diretos.length === 2 ** (L - 1)) {
      const copa: EstadoCopa = { id: r.id, nome: r.nome, temporada: this.e.temporada, faseAtual: 0, diretos, vivos: [...ordenados], fases: [] };
      this.e.copas![r.id] = copa;
      this.criarFase(copa, r, 0, jogam);
      return;
    }
    let P = 1;
    while (P * 2 <= Math.min(ordenados.length, 2 ** L)) P *= 2;
    const lista = ordenados.slice(0, P);
    const inicio = L - Math.log2(P);
    const copa: EstadoCopa = { id: r.id, nome: r.nome, temporada: this.e.temporada, faseAtual: inicio, faseInicial: inicio, diretos: [], vivos: [...lista], fases: [] };
    this.e.copas![r.id] = copa;
    this.criarFase(copa, r, inicio, lista);
  }

  /** Copas que nascem depois de uma fase de grupos (mata-mata da Série D). */
  verificarGatilhos() {
    for (const r of this.regras()) {
      if (r.gatilho !== 'grupos' || !r.grupos || this.e.copas?.[r.id]) continue;
      const grupos = Object.values(this.e.competicoes).filter((c) => (r.estadual ? c.id === r.grupos!.prefixo : c.id.startsWith(r.grupos!.prefixo)));
      if (!grupos.length) continue;
      const ids = new Set(grupos.map((g) => g.id));
      if (this.e.partidas.some((p) => ids.has(p.competicaoId) && !p.jogada)) continue;
      const classificados = grupos.flatMap((g) => this.jogo.tabela(g.id).slice(r.grupos!.pula ?? 0, r.grupos!.classificados).map((l) => l.clubeId));
      this.e.copas = this.e.copas ?? {};
      this.abrir(r, classificados);
      const gid = this.e.gestor.clubeId;
      if (gid && r.estadual && grupos[0].clubes.includes(gid)) {
        const passou = classificados.includes(gid);
        this.jogo.mensagem('diretoria', passou ? `Classificados para o mata-mata do ${r.nomeCurto}!` : `Fora do mata-mata do ${r.nomeCurto}`,
          passou ? `O time ficou entre os ${r.grupos.classificados} primeiros. Agora é mata-mata até a final do estadual.` : 'O time não passou da primeira fase do estadual. Sobra tempo para treinar e ajustar o elenco antes do Brasileiro.', passou);
      } else if (gid && r.continental && grupos.some((g) => g.clubes.includes(gid))) {
        const passou = classificados.includes(gid);
        this.jogo.mensagem('diretoria', !passou ? `Eliminados na primeira fase: ${r.nomeCurto}` : classificados.indexOf(gid) < r.entramDireto || !r.entramDireto ? `Classificados: ${r.nomeCurto}!` : `Na repescagem: ${r.nomeCurto}`,
          !passou ? 'O time não passou da primeira fase. Foco total na liga.' : !r.entramDireto ? 'O time ficou entre os dois primeiros do grupo. Agora é mata-mata.' : classificados.indexOf(gid) < r.entramDireto ? `O time ficou entre os ${r.entramDireto} primeiros e pulou a repescagem. Agora é mata-mata.` : 'O time ficou entre o 9º e o 24º lugar e joga a repescagem por uma vaga nas oitavas.', true);
      } else if (gid && r.acesso?.playoff) {
        const lugar = this.jogo.tabela(grupos[0].id).findIndex((l) => l.clubeId === gid) + 1; if (lugar && lugar <= r.grupos.classificados) this.jogo.mensagem('diretoria', lugar <= (r.grupos.pula ?? 0) ? 'Acesso garantido!' : 'Nos playoffs de acesso!', lugar <= (r.grupos.pula ?? 0) ? 'Os dois primeiros sobem direto. O time está na primeira divisão!' : `O ${lugar}º lugar leva aos playoffs: ida e volta, e quem vencer sobe.`, true);
      } else if (gid && ids.has(this.jogo.clube(gid).divisaoId)) {
        this.jogo.mensagem('diretoria', classificados.includes(gid) ? `Classificados para o mata-mata da ${r.nomeCurto}!` : `Fim da linha na ${r.nomeCurto}`,
          classificados.includes(gid) ? 'O time passou da fase de grupos. Agora é mata-mata: quem chegar à semifinal sobe para a Série C.' : 'O time não passou da fase de grupos. A temporada nacional acabou; resta reforçar o elenco para o ano que vem.', true);
      }
    }
  }

  /** Quantos sobem direto pela tabela: menos, quando os playoffs do ano decidem as outras vagas. */
  vagasDiretas(comp: Competicao): number { const n = comp.acesso?.vagas ?? 0, r = this.regras().find((x) => x.acesso?.playoff && x.grupos?.prefixo === comp.id); return r && (this.e.copas?.[r.id] || this.podeTerPlayoff(comp)) ? n - r.acesso!.vagas : n; }
  /** Os playoffs valem quando a tabela ainda não acabou ou quando eles já foram criados. */
  private podeTerPlayoff(comp: Competicao): boolean { return !this.e.calendario.temporadaEncerrada && this.e.partidas.some((p) => p.competicaoId === comp.id && !p.jogada); }
  playoffDe(comp: Competicao): { de: number; ate: number } | null { const r = this.regras().find((x) => x.acesso?.playoff && x.grupos?.prefixo === comp.id); return r && this.vagasDiretas(comp) < (comp.acesso?.vagas ?? 0) ? { de: (r.grupos!.pula ?? 0) + 1, ate: r.grupos!.classificados } : null; }

  /** Clubes que sobem pela copa (semifinalistas da Série D), se a copa já chegou lá. */
  acessosPorCopa(): { de: string; para: string; clubeId: string }[] {
    const lista: { de: string; para: string; clubeId: string }[] = [];
    for (const r of this.regras()) {
      const copa = this.e.copas?.[r.id];
      if (!r.acesso || !copa) continue;
      if (r.acesso.playoff) { for (const id of copa.fases.at(-1)?.partidas ?? []) { const v = this.achar(id)?.vencedorId; if (v) lista.push({ de: this.jogo.clube(v).divisaoId, para: r.acesso.para, clubeId: v }); } continue; }
      const fase = copa.fases[r.fases.length - Math.log2(r.acesso.vagas)];
      const ids = fase ? fase.partidas.flatMap((id) => { const p = this.e.partidas.find((x) => x.id === id); return p ? [p.mandanteId, p.visitanteId] : []; }) : [];
      for (const id of ids.slice(0, r.acesso.vagas)) lista.push({ de: this.jogo.clube(id).divisaoId, para: r.acesso.para, clubeId: id });
    }
    return lista;
  }

  private dataFase(r: RegraCopa, i: number, clubes: string[]): number {
    let dia = naTemporada(this.e.temporada, r.fases[i].data);
    const set = new Set(clubes);
    while (this.e.partidas.some((p) => p.dia === dia && (set.has(p.mandanteId) || set.has(p.visitanteId)))) dia++;
    return dia;
  }

  /** Cada confronto tem o seu dia: o mais perto da data da fase em que os dois times tenham descanso (3 dias de um jogo para o outro). */
  private dataDoJogo(base: number, a: string, b: string, de = -3, ate = 14, ida?: number, minimo = 150): number {
    const dias = this.e.partidas.filter((p) => Math.abs(p.dia - base) < 16 && [p.mandanteId, p.visitanteId].some((x) => x === a || x === b)).map((p) => p.dia); if (ida !== undefined) dias.push(ida);
    // mata-mata também respeita a data de seleções: jogar desfalcado é pior do que jogar com menos descanso
    const fora = this.pausasDo(this.e.competicoes[this.jogo.clube(a).divisaoId]);
    let melhor = base, nota = -Infinity;
    // fase que atrasou: a busca começa em dia que ainda não passou, nunca antes
    const primeiro = Math.max(base + de, this.e.dia + 3), ultimo = Math.max(base + ate, primeiro + 9); melhor = Math.max(base, primeiro);
    for (let dia = primeiro; dia <= ultimo; dia++) {
      const k = dia - base;
      const folga = Math.min(3, ...dias.map((d) => Math.abs(d - dia))), n = folga * 100 - Math.abs(k) - (fora.some(([x, y]) => dia >= x && dia <= y) ? 350 : 0);
      if (n > nota) { nota = n; melhor = dia; }
    }
    // tudo ali é data de seleções ou está em cima de outro jogo: fica para o primeiro dia bom depois
    if (nota < minimo) { const x = this.primeiroDiaBom(ultimo + 1, [a, b], this.e.calendario.viradaAno - 25, ida); if (x !== null) return x; }
    return melhor;
  }

  /** Dias em que a liga dada para por causa das seleções. */
  private pausasDo(comp?: Competicao): [number, number][] { return comp ? this.jogo.selecoes.pausas(this.e.temporada, this.jogo.confedDa(comp), comp.pais ?? 'BRA') : []; }
  /** Primeiro dia com três de descanso para os dois times, fora das datas de seleções. */
  private primeiroDiaBom(de: number, clubes: string[], ate: number, ida?: number, menos?: string): number | null {
    const meus = this.e.partidas.filter((p) => p.id !== menos && clubes.some((c) => p.mandanteId === c || p.visitanteId === c)).map((p) => p.dia); if (ida !== undefined) meus.push(ida);
    const fora = clubes.flatMap((c) => this.pausasDo(this.e.competicoes[this.jogo.clube(c).divisaoId]));
    for (let d = Math.max(de, this.e.dia + 3); d <= ate; d++) if (meus.every((x) => Math.abs(x - d) >= 3) && !fora.some(([x, y]) => d >= x && d <= y)) return d;
    return null;
  }
  /** Adia um jogo para a primeira data possível, sem encostar em outro. No confronto de ida e volta, a volta anda junto. Devolve o dia novo ou null. */
  adiar(p: Partida, desde = this.e.dia + 3): number | null {
    const volta = p.jogoDeIda ? this.e.partidas.find((x) => x.ida === p.id && !x.jogada) : undefined, dois = [p.mandanteId, p.visitanteId], ate = this.e.calendario.viradaAno - (volta ? 14 : 8), antes = volta?.dia;
    if (volta) volta.dia = -999; const dia = this.primeiroDiaBom(Math.max(desde, p.ida ? (this.achar(p.ida)?.dia ?? 0) + 3 : 0), dois, ate, undefined, p.id); if (volta) volta.dia = antes!;
    if (dia === null) return null; p.dia = dia;
    if (volta && volta.dia < dia + 3) volta.dia = this.primeiroDiaBom(dia + 3, dois, this.e.calendario.viradaAno - 8, dia, volta.id) ?? dia + 4;
    this.e.calendario.fimTemporada = Math.max(this.e.calendario.fimTemporada, (volta ?? p).dia + 1); this.e.partidas.sort((a, b) => a.dia - b.dia); return dia;
  }
  /** Olha os próximos dias do seu time: jogo em data de seleções, em cima de outro ou com o elenco na seleção é adiado sozinho. */
  conferirAgenda() {
    const gid = this.e.gestor.clubeId; if (!gid || !this.e.partidas.length) return; this.descansoDoGestor(); const hoje = this.e.dia, meus = this.jogo.partidasDoClube(gid).filter((p) => !p.jogada && p.dia > hoje && p.dia <= hoje + 6);
    for (const p of meus) {
      const fora = this.pausasDo(this.e.competicoes[this.jogo.clube(gid).divisaoId]).some(([a, b]) => p.dia >= a && p.dia <= b), elenco = this.jogo.elenco(gid), chamados = elenco.filter((j) => this.jogo.selecoes.estaraFora(j.id, p.dia)).length, livres = elenco.filter((j) => j.lesaoDias <= p.dia - hoje).length - chamados;
      const motivo = fora && chamados > 1 ? 'cai em data de seleções' : chamados >= 6 || (chamados > 1 && livres < 14) ? `tiraria ${chamados} convocados do seu time` : null; if (!motivo) continue;
      const antes = p.dia, novo = this.adiar(p, Math.max(hoje + 3, this.jogo.selecoes.voltam(elenco.map((j) => j.id), p.dia))); if (novo === null || novo === antes) continue;
      const adv = this.jogo.clube(p.mandanteId === gid ? p.visitanteId : p.mandanteId); this.jogo.mensagem('imprensa', `Jogo adiado: ${adv.nomeCurto}`, `O jogo de ${formatarDataCurta(antes)} ${motivo} e passou para ${formatarDataCurta(novo)}.`, true);
    }
  }

  /** Jogos do seu time com menos de três dias entre eles mudam de data, com aviso. */
  descansoDoGestor() {
    const gid = this.e.gestor.clubeId; if (!gid || this.e.calendario.temporadaEncerrada) return; const l = this.darDescanso(new Set([gid])).filter(({ p }) => p.mandanteId === gid || p.visitanteId === gid); if (!l.length) return;
    this.jogo.mensagem('imprensa', l.length === 1 ? 'Jogo remarcado' : `${l.length} jogos remarcados`, `A tabela não dava os três dias de descanso entre um jogo e outro. ${l.map(({ p, antes }) => `${this.jogo.clube(p.mandanteId).nomeCurto} x ${this.jogo.clube(p.visitanteId).nomeCurto}: de ${formatarDataCurta(antes)} para ${formatarDataCurta(p.dia)}`).join('. ')}.`, true);
  }

  /** Meios de semana já tomados pelas copas que os clubes de uma liga jogam: as rodadas extras da liga fogem deles. */
  semanasDeCopa(comp: Competicao): number[] {
    const ano = this.e.temporada, pais = comp.pais ?? 'BRA', l: number[] = [], dia = (d: { mes: number; dia: number }) => diaDe(ano, d.mes, d.dia); if (comp.nivel > 2 || comp.estadual || comp.continental) return l;
    for (const r of REGRAS_COPAS) if (r.pais === pais && !r.supercopa && !r.acesso) for (const f of r.fases) { { const m = naTemporada(ano, f.data); l.push(m); if (this.formato(r.id).duas.includes(f.nome)) l.push(f.ida ? naTemporada(ano, f.ida) : m - 7); } }
    if (comp.nivel === 1) for (const c of this.jogo.copasDoContinente(this.jogo.confedDa(comp))) { if (c.datas) l.push(...c.datas.map((x) => noDiaDaSemana(dia(x), c.diaSemana))); else for (let d = dia(c.inicio); d <= dia(c.fim); d++) if (partes(d).semana === c.diaSemana) l.push(d); for (const f of c.fases) l.push(dia(f.data), dia(f.data) - 7); }
    return l;
  }

  /** A copa nacional ganhou uma fase: quem estava no meio de uma no formato antigo continua de onde parou. */
  acertarFormato() {
    const c = this.e.copas?.['copa-br'], r = this.regra('copa-br'); if (!c || c.campeao || c.entradaDosDiretos || !r?.diretosNaFase || c.fases.find(Boolean)?.nome !== '1ª fase' || c.faseInicial) return;
    c.fases = [null as never, ...c.fases]; c.faseAtual++; c.faseInicial = 1;
  }

  /** Jogo que ficou para trás sem ser jogado (carreiras de antes do conserto): ganha data nova ou, se a volta já decidiu, sai do calendário. */
  remarcarPerdidas() {
    const some = new Set<string>();
    for (const p of this.e.partidas) {
      if (p.jogada || p.dia >= this.e.dia) continue; const volta = p.jogoDeIda ? this.e.partidas.find((x) => x.ida === p.id) : undefined;
      if (volta?.jogada) { some.add(p.id); continue; }
      p.dia = this.dataDoJogo(this.e.dia + 3, p.mandanteId, p.visitanteId, 0, 9);
      if (volta && volta.dia < p.dia + 3) volta.dia = this.dataDoJogo(p.dia + 3, p.mandanteId, p.visitanteId, 0, 9, p.dia);
    }
    if (some.size) this.e.partidas = this.e.partidas.filter((p) => !some.has(p.id));
    this.e.partidas.sort((a, b) => a.dia - b.dia);
  }

  /** Três dias entre um jogo e outro do mesmo time: quem muda é o jogo de liga ou estadual, o mais perto possível da data e fora das datas de seleções. */
  separarDatas(so?: Set<string>) { for (let volta = 0; volta < 5; volta++) if (!this.umaPassada(so, volta >= 3) && volta >= 3) break; this.darDescanso(so); }
  /**
   * Regra das 66 horas: ninguém joga com menos de três dias entre um jogo e outro. O que sobrou apertado depois das passadas comuns se resolve aqui:
   * a copa anda alguns dias, ou o jogo de liga vai para a primeira data livre dos dois times, mesmo depois da última rodada (como jogo atrasado de verdade).
   * As duas últimas rodadas da liga não saem do lugar. Devolve os jogos que mudaram.
   */
  darDescanso(so?: Set<string>): { p: Partida; antes: number }[] {
    const hoje = this.e.dia, mudou = new Map<Partida, number>(), porClube = new Map<string, Partida[]>(), limite = this.e.calendario.viradaAno - 10;
    for (const p of this.e.partidas) for (const c of [p.mandanteId, p.visitanteId]) (porClube.get(c) ?? porClube.set(c, []).get(c)!).push(p);
    const folga = (p: Partida, d: number) => menorDistancia(porClube.get(p.mandanteId)!, p, d, menorDistancia(porClube.get(p.visitanteId)!, p, d, 3)), fixa = (p: Partida) => { const c = this.e.competicoes[p.competicaoId]; return !!c && (!!c.continental || (c.nivel < 4 && c.turnos === 2 && p.rodada > (c.clubes.length - 1) * 2 - 2)); };
    const cabe = (p: Partida, d: number) => d > hoje + 2 && d <= limite && folga(p, d) >= 3 && ![p.mandanteId, p.visitanteId].some((c) => this.pausasDo(this.e.competicoes[this.jogo.clube(c).divisaoId]).some(([a, b]) => d >= a && d <= b));
    // meio de semana das copas: jogo de liga remarcado não entra ali
    const semanas = new Map<string, number[]>(), deCopa = (p: Partida, d: number) => { const c = this.e.competicoes[p.competicaoId]; if (!c) return false; const l = semanas.get(c.id) ?? semanas.set(c.id, this.semanasDeCopa(c)).get(c.id)!; return l.some((x) => Math.abs(x - d) <= 2); };
    const antesDaProxima = (p: Partida) => { const s = this.regra(p.competicaoId)?.fases[p.rodada]; return s ? naTemporada(this.e.temporada, s.ida ?? s.data) - 5 : p.dia + 6; };
    for (let volta = 0; volta < 6; volta++) {
      let n = 0;
      for (const p of this.e.partidas) {
        if (p.jogada || p.dia <= hoje + 1 || (so && !so.has(p.mandanteId) && !so.has(p.visitanteId)) || fixa(p) || folga(p, p.dia) >= 3) continue;
        const copa = !this.e.competicoes[p.competicaoId], par = p.ida ? this.achar(p.ida) : p.jogoDeIda ? this.e.partidas.find((x) => x.ida === p.id) : undefined, ordem = (d: number) => !par || (p.ida ? d >= par.dia + 3 : d <= par.dia - 3), antes = p.dia; let novo: number | undefined;
        for (let k = 1; k <= 5 && novo === undefined; k++) novo = [p.dia - k, p.dia + k].find((d) => ordem(d) && cabe(p, d) && (volta > 3 || !deCopa(p, d)));
        // longe: primeiro a liga; a copa só na volta seguinte, e sem encostar na próxima fase
        if (novo === undefined && (copa ? volta > 1 && !p.jogoDeIda : !p.fase && volta)) for (let d = p.dia + 6; d <= (copa ? Math.min(limite, p.dia + 24, antesDaProxima(p)) : limite); d++) if (ordem(d) && cabe(p, d) && (volta > 2 || !deCopa(p, d))) { novo = d; break; }
        if (novo === undefined) continue; p.dia = novo; n++; if (!mudou.has(p)) mudou.set(p, antes);
      }
      if (!n && volta > 3) break;
    }
    if (mudou.size) { this.e.calendario.fimTemporada = Math.max(this.e.calendario.fimTemporada, ...[...mudou.keys()].map((p) => p.dia + 1)); this.e.partidas.sort((a, b) => a.dia - b.dia); }
    return [...mudou].filter(([p, antes]) => p.dia !== antes).map(([p, antes]) => ({ p, antes }));
  }
  private umaPassada(so?: Set<string>, ultima = false): number {
    let mudou = 0; const pausas = new Map<string, [number, number][]>(), pausa = (id: string) => { const c = this.e.competicoes[id], f = `${this.jogo.confedDa(c) ?? ''}|${c?.pais ?? 'BRA'}`; return pausas.get(f) ?? pausas.set(f, this.pausasDo(c)).get(f)!; };
    const porClube = new Map<string, Partida[]>();
    for (const p of this.e.partidas) for (const c of [p.mandanteId, p.visitanteId]) (porClube.get(c) ?? porClube.set(c, []).get(c)!).push(p);
    const deIda = new Map(this.e.partidas.filter((p) => p.ida).map((p) => [p.ida!, p])), porId = new Map(this.e.partidas.filter((p) => p.jogoDeIda).map((p) => [p.id, p]));
    for (const p of this.e.partidas) {
      const comp = this.e.competicoes[p.competicaoId]; if (p.jogada || !comp || (comp.nivel < 4 && comp.turnos === 2 && p.rodada > (comp.clubes.length - 1) * 2 - 2 && p.dia > this.e.calendario.fimTemporada - 25) || (comp.continental && !pausa(p.competicaoId).some(([a, b]) => p.dia >= a && p.dia <= b)) || (so && !so.has(p.mandanteId) && !so.has(p.visitanteId))) continue;
      const la = porClube.get(p.mandanteId)!, lb = porClube.get(p.visitanteId)!, folga = (d: number) => menorDistancia(la, p, d, menorDistancia(lb, p, d, 3));
      const fora = pausa(p.competicaoId), livre = (d: number) => !fora.some(([a, b]) => d >= a && d <= b), naPausa = !livre(p.dia); // data de seleções é sagrada: nem final de estadual entra
      if (folga(p.dia) >= 3 && !naPausa) continue;
      const dia = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9, 10, -10, 11, -11, 12, -12, 13, 14].map((k) => p.dia + k).filter((d) => d > this.e.dia && d < this.e.calendario.fimTemporada && livre(d) && d < (deIda.get(p.id)?.dia ?? Infinity) - 1 && d > (p.ida ? porId.get(p.ida)?.dia ?? -Infinity : -Infinity) + 1).sort((a, b) => folga(b) - folga(a))[0];
      if (dia !== undefined && (naPausa || folga(dia) > folga(p.dia)) && folga(dia) >= Math.min(3, folga(p.dia) + (naPausa ? 0 : 1))) { p.dia = dia; mudou++; continue; }
      // nada por perto: vai para a data livre dos dois times mais próxima, antes ou depois (só nas últimas voltas, para não empurrar à toa)
      if (ultima && !p.fase) for (let k = 13; k < 150; k++) { const d = [p.dia + k, p.dia - k].find((x) => x > this.e.dia + 1 && x < this.e.calendario.fimTemporada - 8 && livre(x) && folga(x) >= 3); if (d !== undefined) { p.dia = d; mudou++; break; } }
    }
    this.e.partidas.sort((a, b) => a.dia - b.dia); return mudou;
  }

  private criarFase(copa: EstadoCopa, r: RegraCopa, i: number, clubes: string[]) {
    const rng = criarRng(derivarSemente(this.e.semente, 'copa', copa.id, this.e.temporada, i));
    const pares: [string, string][] = r.semSorteio && i === (copa.faseInicial ?? 0) && (clubes.length > 2 || r.supercopa) ? clubes.slice(0, clubes.length / 2).map((a, k) => [a, clubes[clubes.length - 1 - k]] as [string, string]) : sortearConfrontos(clubes, (id) => this.jogo.clube(id).reputacao, rng);
    const base = this.dataFase(r, i, clubes);
    const nome = r.fases[i].nome, duas = this.formato(copa.id).duas.includes(nome), idas: Partida[] = [], jogo = (mandanteId: string, visitanteId: string, dia: number, mais: Partial<Partida>): Partida => ({ id: this.jogo.novoId('p'), competicaoId: copa.id, rodada: i + 1, dia, mandanteId, visitanteId, jogada: false, fase: nome, ...mais });
    const minimo = pares.length <= 4 ? 40 : 150; // das quartas em diante é a liga que muda de dia
    const partidas: Partida[] = pares.map(([a, b]) => {
      if (!duas) return jogo(a, b, this.dataDoJogo(base, a, b, -3, 14, undefined, minimo), {});
      // quem fez mais (ou tem mais nome) decide em casa
      const [fora, casa] = r.semSorteio && i === (copa.faseInicial ?? 0) ? [b, a] : [a, b], dIda = r.fases[i].ida, d1 = this.dataDoJogo(dIda ? naTemporada(this.e.temporada, dIda) : base - 7, a, b, -3, 9, undefined, minimo), ida = jogo(fora, casa, d1, { fase: `${nome} (ida)`, jogoDeIda: true }); idas.push(ida);
      return jogo(casa, fora, this.dataDoJogo(Math.max(base, d1 + 3), a, b, 0, 14, d1, minimo), { ida: ida.id });
    });
    const dia = Math.min(...[...idas, ...partidas].map((p) => p.dia));
    this.e.partidas.push(...idas, ...partidas);
    this.e.partidas.sort((a, b) => a.dia - b.dia);
    copa.fases[i] = { nome: r.fases[i].nome, dia, partidas: partidas.map((p) => p.id) };
    this.e.calendario.fimTemporada = Math.max(this.e.calendario.fimTemporada, Math.min(this.e.calendario.viradaAno - 7, Math.max(...partidas.map((p) => p.dia)) + 1));
    copa.faseAtual = i; if (this.e.partidas[0].jogada) this.separarDatas(new Set(clubes));
    const gid = this.e.gestor.clubeId;
    const minha = partidas.find((p) => p.mandanteId === gid || p.visitanteId === gid);
    if (minha && i > 0) {
      const adv = this.jogo.clube(minha.mandanteId === gid ? minha.visitanteId : minha.mandanteId);
      this.jogo.mensagem('imprensa', `Sorteio: ${r.nomeCurto}, ${r.fases[i].nome}`, `O sorteio definiu: seu time enfrenta o ${adv.nomeCurto} ${duas ? `em ida e volta e ${minha.mandanteId === gid ? 'decide em casa' : 'decide fora'}` : `em jogo único, ${this.neutro(minha) ? 'em campo neutro' : minha.mandanteId === gid ? 'em casa' : 'fora'}`}. Empate vai para os pênaltis.`, false);
    }
  }

  /** Força para os pênaltis: média dos 5 melhores cobradores e o melhor goleiro. */
  forcaPenaltis(clubeId: string): [number, number] {
    const elenco = this.jogo.elenco(clubeId).filter((j) => j.lesaoDias <= 0);
    const cob = elenco.filter((j) => j.posicao !== 'GOL').map((j) => (j.atr.finalizacao + j.atr.compostura + j.atr.bolasParadas) / 3).sort((a, b) => b - a).slice(0, 5);
    const gol = Math.max(30, ...elenco.filter((j) => j.posicao === 'GOL').map((j) => (j.atr.defesaPenaltis + j.atr.reflexos) / 2));
    return [cob.reduce((s, v) => s + v, 0) / Math.max(1, cob.length), gol];
  }

  /** Depois dos jogos do dia: decide quem avança, paga prêmios e sorteia a próxima fase. */
  aposJogos(lista: Partida[]) {
    for (const p of lista) {
      const copa = this.e.copas?.[p.competicaoId];
      if (!copa || !p.placar || p.vencedorId) continue;
      const r = this.regra(copa.id)!, meu = this.e.gestor.clubeId;
      if (p.jogoDeIda) {
        if (meu === p.mandanteId || meu === p.visitanteId) { const s = (p.placar[0] - p.placar[1]) * (p.mandanteId === meu ? 1 : -1), v = this.contexto(p)?.split('. ')[1] ?? ''; this.jogo.mensagem('diretoria', `${r.nomeCurto}: ${s > 0 ? 'vantagem na ida' : s < 0 ? 'desvantagem na ida' : 'tudo igual na ida'}`, `${s > 0 ? `O time leva ${s} ${s === 1 ? 'gol' : 'gols'} de vantagem para a volta.` : s < 0 ? `O time precisa tirar ${-s} ${s === -1 ? 'gol' : 'gols'} na volta.` : 'Quem vencer a volta avança.'} ${v}.`, false); }
        continue;
      }
      const ida = this.daIda(p) ?? [0, 0];
      let [gm, gv] = [p.placar[0] + ida[0], p.placar[1] + ida[1]];
      if (gm === gv) {
        const rng = criarRng(derivarSemente(this.e.semente, p.id, 'penaltis'));
        const [cm, gom] = this.forcaPenaltis(p.mandanteId);
        const [cv, gov] = this.forcaPenaltis(p.visitanteId);
        p.penaltis ??= disputaPenaltis(rng, cm, gom, cv, gov); // quem jogou a própria disputa já traz o resultado
        [gm, gv] = p.penaltis;
      }
      p.vencedorId = gm > gv ? p.mandanteId : p.visitanteId;
      const perdedor = p.vencedorId === p.mandanteId ? p.visitanteId : p.mandanteId;
      copa.vivos = copa.vivos.filter((id) => id !== perdedor);
      const fase = copa.faseAtual;
      const premio = r.fases[fase].premio;
      this.jogo.lancar(this.jogo.clube(p.vencedorId), 'Premiação da copa', premio);
      const gid = this.e.gestor.clubeId;
      if (gid === p.vencedorId) {
        const prox = r.fases[fase + 1]?.nome;
        if (r.acesso?.playoff) { this.jogo.mensagem('diretoria', 'SUBIMOS!', `O time venceu o playoff${p.penaltis ? ` nos pênaltis (${p.penaltis[0]} a ${p.penaltis[1]})` : ''} e vai jogar a primeira divisão.`, true); this.jogo.mudarConfianca(12); continue; }
        this.jogo.mensagem('diretoria', prox ? `Classificados: ${prox}!` : `CAMPEÕES ${r.estadual ? 'DO' : 'DA'} ${(r.estadual ? r.nomeCurto : copa.nome).toUpperCase()}!`,
          prox ? `Vitória ${naFase(r.fases[fase].nome)}${p.penaltis ? ` nos pênaltis (${p.penaltis[0]} a ${p.penaltis[1]})` : ''}. O clube garantiu ${dinheiro(premio)} de premiação e está ${naFase(prox)}.`
            : `Que noite! O título ${r.estadual ? 'do' : 'da'} ${copa.nome} é nosso. Premiação de ${dinheiro(premio + r.premioCampeao)}.`, true);
        if (!prox) this.jogo.mudarConfianca(r.estadual ? 6 : r.supercopa ? 5 : 15);
      } else if (gid === perdedor && r.supercopa) {
        this.jogo.mensagem('diretoria', `${fase === r.fases.length - 1 ? 'Vice' : 'Fora'} da ${r.nomeCurto}`, 'A taça ficou para o próximo ano.', false);
      } else if (gid === perdedor) {
        this.jogo.mensagem('diretoria', `Eliminados ${r.estadual ? 'do' : 'da'} ${r.estadual ? r.nomeCurto : copa.nome}`, `O time caiu ${naFase(r.fases[fase].nome)}${p.penaltis ? ` nos pênaltis (${Math.min(...p.penaltis)} a ${Math.max(...p.penaltis)})` : ''}. ${r.estadual ? 'Agora é preparar o time para o Brasileiro.' : 'Foco total no campeonato.'}`, false);
        if (r.estadual && fase === r.fases.length - 1) this.jogo.mudarConfianca(-1);
      }
    }
    // o índice é montado uma vez: procurar jogo por jogo nas 20 mil partidas do ano, para cada copa e todo dia, travava as carreiras longas
    let indice: Map<string, Partida> | null = null; const partida = (id: string) => (indice ??= new Map(this.e.partidas.map((p) => [p.id, p]))).get(id);
    for (const copa of Object.values(this.e.copas ?? {})) {
      if (copa.campeao) continue;
      const fase = copa.fases[copa.faseAtual];
      if (!fase) continue;
      const jogos = fase.partidas.map(partida).filter(Boolean) as Partida[];
      if (jogos.length && jogos.every((p) => p.vencedorId)) {
        const r = this.regra(copa.id)!;
        const vencedores = jogos.map((p) => p.vencedorId!);
        if (vencedores.length === 1 && copa.faseAtual === r.fases.length - 1) {
          copa.campeao = vencedores[0];
          const final = jogos[0];
          copa.vice = final.vencedorId === final.mandanteId ? final.visitanteId : final.mandanteId;
          this.jogo.lancar(this.jogo.clube(copa.campeao), 'Premiação da copa', r.premioCampeao);
          if (copa.campeao === this.e.gestor.clubeId) { this.e.gestor.titulos.push({ temporada: this.e.temporada, competicaoId: copa.id, clubeId: copa.campeao }); this.jogo.patrocinios.titulo(copa.nome); }
          else if (r.preliminar || (r.supercopa && !r.supercopa.de) ? r.pais === (this.jogo.clubeDoGestor() ? this.jogo.competicaoDoClube(this.e.gestor.clubeId!).pais ?? 'BRA' : '') : !r.estadual || this.e.competicoes[r.grupos?.prefixo ?? '']?.clubes.includes(this.e.gestor.clubeId ?? '') || ['RJ', 'SP', 'MG', 'RS'].includes(this.e.competicoes[r.grupos?.prefixo ?? '']?.estadual?.uf ?? '')) this.jogo.mensagem('imprensa', `${this.jogo.clube(copa.campeao).nomeCurto} é campeão ${r.estadual ? "do" : "da"} ${r.nomeCurto}`, `O ${this.jogo.clube(copa.campeao).nome} venceu o ${this.jogo.clube(copa.vice).nome} na final.`, false);
          continue;
        }
        const proximos = copa.faseAtual === (copa.entradaDosDiretos !== undefined ? copa.entradaDosDiretos - 1 : copa.faseInicial ?? 0) ? [...copa.diretos, ...vencedores] : vencedores;
        if (copa.faseAtual + 1 < r.fases.length) this.criarFase(copa, r, copa.faseAtual + 1, proximos);
      }
    }
  }

  /** Nome de exibição de qualquer competição (liga ou copa). */
  nome(id: string): string {
    const doPacote = this.jogo.nomeCopa(id); return this.e.competicoes[id]?.nome ?? this.e.copas?.[id]?.nome ?? this.regra(id)?.nome ?? (doPacote !== id ? doPacote : undefined) ?? (this.jogo.selecoes.regra(id.split(':')[0]) ? this.jogo.selecoes.nome(id) : id);
  }
}
