/** Treinar seleção sem largar o clube: convites, negociação, contrato, avaliação e troca de seleção. */
import { melhorFormacao } from '../nucleo/tatica/escalacao';
import regras from '../../dados/selecoes.json';
import { clamp, criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { diasDaJanela } from '../nucleo/competicoes/selecoes';
import type {
  ContratoSelecao,
  ConviteSelecao,
  DuracaoSelecao,
  InicioSelecao,
  MetaSelecao,
  Partida,
  TermosSelecao,
  TorneioSelecoes,
} from '../nucleo/entidades/tipos';
import { diaDe, formatarDataCurta, partes } from '../nucleo/tempo/datas';
import type { Selecoes } from './selecoes';

const C = regras.convite,
  A = regras.avaliacao;
export const NOMES_TERMOS = { inicio: C.inicios, duracao: C.duracoes, meta: C.metas } as {
  inicio: Record<InicioSelecao, string>;
  duracao: Record<DuracaoSelecao, string>;
  meta: Record<MetaSelecao, string>;
};

export class CarreiraSelecao {
  constructor(private s: Selecoes) {}
  private get jogo() {
    return this.s.jogo;
  }
  private get e() {
    return this.s.jogo.estado;
  }
  get st() {
    return this.s.st.carreira;
  }
  /** Seleção que o gestor comanda hoje. */
  get meuId(): string | null {
    return this.e.selecoes?.carreira.atual?.selecaoId ?? null;
  }
  private nome(id: string) {
    return this.s.st.times[id].nome;
  }

  // prestígio e exigência
  exigencia(id: string): number {
    const l = this.s.ranking(),
      r = l.findIndex((x) => x.id === id);
    return Math.round(
      C.exigencia.topo -
        (C.exigencia.topo - C.exigencia.base) * (r / (l.length - 1)) ** C.exigencia.curva,
    );
  }
  private titulosRecentes() {
    return this.e.gestor.titulos.filter((t) => t.temporada >= this.e.temporada - 1).length;
  }
  /** Reputação somada ao nível de treinador, a títulos recentes e ao trabalho na seleção atual. */
  prestigio(): number {
    const a = this.st.atual,
      n = a ? (a.confianca - A.inicial) / 5 : 0;
    return Math.round(
      clamp(
        this.e.gestor.reputacao +
          Math.min(C.maxNivel, (this.jogo.vivencia.nivel().nivel - 1) * C.porNivel) +
          Math.min(10, this.titulosRecentes() * 3) +
          n,
        1,
        99,
      ),
    );
  }
  /** Fração dos pontos ganhos nos últimos jogos do clube. */
  aproveitamento(): number {
    const g = this.e.gestor.clubeId;
    if (!g) return 0.3;
    const l = this.jogo
      .partidasDoClube(g)
      .filter((p) => p.jogada && p.placar)
      .slice(-12);
    if (l.length < 6) return 0.4;
    return (
      l.reduce((s, p) => {
        const d = (p.placar![0] - p.placar![1]) * (p.mandanteId === g ? 1 : -1);
        return s + (d > 0 ? 3 : d === 0 ? 1 : 0);
      }, 0) /
      (l.length * 3)
    );
  }
  // interesse declarado: ajuda, não garante
  get interesse(): string[] {
    return this.st.interesse ?? [];
  }
  readonly maxInteresse = C.interesse.maximo;
  alternarInteresse(id: string) {
    const l = this.interesse;
    this.st.interesse = l.includes(id)
      ? l.filter((x) => x !== id)
      : l.length < C.interesse.maximo
        ? [...l, id]
        : l;
  }
  /** Quão perto o gestor está de ser chamado por essa seleção. */
  alcance(id: string): 'acima' | 'perto' | 'possivel' {
    const d = this.exigencia(id) - this.prestigio();
    return d <= C.folgaAcima ? 'possivel' : d <= C.folgaAcima + 10 ? 'perto' : 'acima';
  }
  /** A área da seleção só existe com convite na mesa, contrato acertado ou cargo ocupado. */
  get aberta(): boolean {
    return !!(this.st.atual || this.st.proximo || this.st.convites.length);
  }
  private responder(conviteId: string, texto: string) {
    for (const m of this.e.caixa)
      if (m.acao?.tipo === 'conviteSelecao' && m.acao.conviteId === conviteId)
        m.resolvida ??= texto;
  }
  chanceDeConvite(): number {
    return clamp(
      C.chanceBase +
        (this.aproveitamento() - 0.42) * C.porAproveitamento +
        this.titulosRecentes() * C.porTitulo,
      0.03,
      0.75,
    );
  }
  /** Seleções que hoje chamariam o gestor. */
  interessadas(): string[] {
    const p = this.prestigio(),
      eu = this.meuId,
      minha = eu ? this.exigencia(eu) : -1,
      rec = this.st.recusadas ?? {},
      fora = new Set([eu, this.st.proximo?.selecaoId, ...this.st.convites.map((c) => c.selecaoId)]);
    return this.s
      .ranking()
      .map((x) => x.id)
      .filter((id) => {
        const q = this.exigencia(id);
        return (
          !fora.has(id) &&
          q <= p + C.folgaAcima + (this.interesse.includes(id) ? C.interesse.folga : 0) &&
          q >= p - C.faixaAbaixo &&
          q > minha + 3 &&
          this.e.dia - (rec[id] ?? -999) > C.repeticao
        );
      });
  }

  diario() {
    const st = this.st,
      d = this.e.dia,
      inicio = diaDe(2027, 1, 10);
    if (st.atual && d >= st.atual.fim) this.terminar('Contrato cumprido', true);
    if (st.proximo && d >= st.proximo.inicio) {
      if (st.atual) this.terminar('Saiu para outra seleção', false);
      this.assumir(st.proximo);
      st.proximo = undefined;
    }
    for (const c of st.convites.filter((x) => x.expira < d)) {
      (st.recusadas ??= {})[c.selecaoId] = d;
      this.responder(c.id, 'O prazo passou e o convite expirou.');
    }
    st.convites = st.convites.filter((x) => x.expira >= d);
    st.checado ??= d;
    if (d - st.checado < C.intervalo || !this.e.gestor.clubeId) return;
    st.checado = d;
    if (
      d - Math.min(this.e.gestor.desde ?? inicio, inicio) < C.diasMinimos ||
      st.convites.length >= C.maximoAbertos ||
      st.proximo
    )
      return;
    const rng = criarRng(derivarSemente(this.e.semente, 'convite', d)),
      l = this.interessadas();
    if (
      !l.length ||
      !rng.chance(
        Math.min(
          0.85,
          this.chanceDeConvite() *
            (l.some((id) => this.interesse.includes(id)) ? C.interesse.chance : 1),
        ),
      )
    )
      return;
    const confed = this.jogo.confedDa(this.jogo.competicaoDoClube(this.e.gestor.clubeId));
    this.convidar(
      rng.weighted(
        l,
        (id) =>
          (this.exigencia(id) - 15) ** 1.6 *
          (this.s.st.times[id].confed === confed ? 2.2 : 1) *
          (this.interesse.includes(id) ? C.interesse.peso : 1),
      ),
    );
  }
  convidar(id: string, renovacao = false) {
    const rng = criarRng(derivarSemente(this.e.semente, 'termos', id, this.e.dia)),
      termos: TermosSelecao = {
        inicio: renovacao ? 'agora' : rng.pick(['agora', 'janela', 'janela', 'ano'] as const),
        duracao: rng.pick(['torneio', 'copa', 'copa', 'dois'] as const),
        meta: 'normal',
      },
      r = this.s.posicao(id);
    const conviteId = this.jogo.novoId('cs');
    this.st.convites.push({
      id: conviteId,
      selecaoId: id,
      dia: this.e.dia,
      expira: this.e.dia + C.validade,
      termos,
      paciencia: C.paciencia,
      renovacao,
      fala: renovacao
        ? 'Gostamos do trabalho e queremos continuar com você.'
        : 'Acompanhamos o seu trabalho no clube e queremos você no comando da seleção.',
    });
    this.jogo.mensagem(
      'diretoria',
      renovacao ? `${this.nome(id)} quer renovar` : `Convite: seleção de ${this.nome(id)}`,
      `${renovacao ? `A federação de ${this.nome(id)} propõe um novo contrato.` : `A federação de ${this.nome(id)} (${r}ª no ranking mundial) convida você para treinar a seleção sem deixar o clube.`}\nA resposta vale até ${formatarDataCurta(this.e.dia + C.validade)}. Abra o convite para aceitar, recusar ou negociar início, duração e meta.`,
      true,
    );
    this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'conviteSelecao', conviteId };
  }

  // negociação
  /** Chance de a federação aceitar outros termos. Cumprir o que ela pediu é sempre aceito. */
  chance(c: ConviteSelecao, t: TermosSelecao): number {
    const q = c.termos;
    if (
      t.inicio === q.inicio &&
      t.duracao === q.duracao &&
      (t.meta === q.meta || t.meta === 'ousada')
    )
      return 1;
    const folga = (this.prestigio() - this.exigencia(c.selecaoId)) * 0.02;
    return clamp(
      0.92 +
        folga -
        (t.inicio !== q.inicio ? (t.inicio === 'ano' ? 0.3 : 0.16) : 0) -
        (t.duracao !== q.duracao ? 0.16 : 0) -
        (t.meta === 'leve' ? 0.28 : t.meta === 'ousada' ? -0.14 : 0) -
        (C.paciencia - c.paciencia) * 0.05,
      0.08,
      0.97,
    );
  }
  propor(id: string, t: TermosSelecao): { ok: boolean; motivo: string } {
    const c = this.st.convites.find((x) => x.id === id);
    if (!c) return { ok: false, motivo: 'O convite expirou.' };
    const rng = criarRng(
      derivarSemente(this.e.semente, 'resposta', id, c.paciencia, t.inicio, t.duracao, t.meta),
    );
    if (rng.chance(this.chance(c, t))) {
      this.fechar(c, t);
      return {
        ok: true,
        motivo: `Fechado. Você assume ${this.nome(c.selecaoId)} em ${formatarDataCurta(this.diaInicio(t.inicio))}.`,
      };
    }
    if (--c.paciencia <= 0) {
      this.recusar(id, 'A federação cansou de negociar e retirou o convite.');
      return { ok: false, motivo: 'A federação cansou de negociar e retirou o convite.' };
    }
    const q = c.termos,
      muda =
        [
          t.meta === 'leve' ? 'a meta' : '',
          t.duracao !== q.duracao ? 'a duração' : '',
          t.inicio !== q.inicio ? 'a data de início' : '',
        ].filter(Boolean)[0] ?? 'os termos';
    c.fala = `Do jeito que está não dá. Reveja ${muda}. ${c.paciencia === 1 ? 'É a última conversa.' : `Ainda conversamos mais ${c.paciencia} vezes.`}`;
    return { ok: false, motivo: c.fala };
  }
  recusar(id: string, motivo = 'Você recusou o convite.') {
    const c = this.st.convites.find((x) => x.id === id);
    if (!c) return;
    this.responder(id, motivo);
    (this.st.recusadas ??= {})[c.selecaoId] = this.e.dia;
    this.st.convites = this.st.convites.filter((x) => x !== c);
  }
  diaInicio(i: InicioSelecao): number {
    const d = this.e.dia,
      p = partes(d);
    if (i === 'agora') return d + 1;
    if (i === 'ano') return diaDe(p.ano + 1, 1, 9);
    for (const ano of [p.ano, p.ano + 1])
      for (const j of Object.values(regras.janelas)) {
        const x = diasDaJanela(ano, j)[0] - 8;
        if (x > d) return x;
      }
    return d + 1;
  }
  diaFim(dur: DuracaoSelecao, inicio: number, id: string): number {
    if (dur === 'dois') return inicio + 730;
    const a = partes(inicio).ano,
      tem = (ano: number) =>
        regras.torneios.some(
          (r) =>
            r.tipo === 'fase-final' &&
            r.resto === ano % 4 &&
            (r.id === 'sel-mundo' ||
              (dur === 'torneio' &&
                'confed' in r &&
                (r.confed === this.s.st.times[id].confed ||
                  (r as { convidados?: { confed: string } }).convidados?.confed ===
                    this.s.st.times[id].confed))),
        );
    for (let y = a; y < a + 6; y++)
      if (tem(y) && diaDe(y, 7, 28) > inicio + 60) return diaDe(y, 7, 28);
    return inicio + 730;
  }
  private fechar(c: ConviteSelecao, t: TermosSelecao) {
    const inicio = this.diaInicio(t.inicio);
    this.st.convites = this.st.convites.filter((x) => x !== c);
    this.responder(c.id, `Convite aceito. Você assume em ${formatarDataCurta(inicio)}.`);
    this.st.proximo = {
      selecaoId: c.selecaoId,
      inicio,
      fim: this.diaFim(t.duracao, inicio, c.selecaoId),
      termos: t,
      confianca: A.inicial,
      jogos: 0,
      vitorias: 0,
      empates: 0,
      derrotas: 0,
    };
  }
  private assumir(c: ContratoSelecao) {
    this.st.atual = c;
    const st = this.s.st,
      id = c.selecaoId;
    delete st.convocados[id];
    const t = st.times[id].tatica;
    Object.assign(t, { escalacao: null, posicoes: null });
    t.formacao = melhorFormacao(this.s.elenco(id), t);
    const prox = this.s.proxima(id);
    this.jogo.mensagem(
      'diretoria',
      `Você é o técnico de ${this.nome(id)}`,
      `Contrato até ${formatarDataCurta(c.fim)} de ${partes(c.fim).ano}. ${this.textoMeta(c)}\n${prox ? `Primeiro jogo: ${this.s.nomeJogo(prox)}, em ${formatarDataCurta(prox.dia)}.` : 'Os jogos aparecem nas próximas datas de seleções.'} Você segue no clube normalmente. Os clubes param nas datas de seleções quando o calendário deixa.`,
      true,
    );
  }
  sair() {
    if (this.st.atual) {
      this.e.gestor.reputacao = clamp(this.e.gestor.reputacao - 2, 1, 100);
      this.terminar('Pediu para sair', false);
    }
  }
  private terminar(motivo: string, renovar: boolean) {
    const c = this.st.atual;
    if (!c) return;
    this.st.historico.push({ ...c, fimReal: this.e.dia, motivo });
    this.st.atual = undefined;
    const boa = c.confianca >= 50;
    if (renovar && boa && !this.st.proximo) this.convidar(c.selecaoId, true);
    else {
      (this.st.recusadas ??= {})[c.selecaoId] = this.e.dia;
      this.jogo.mensagem(
        'diretoria',
        `Fim do ciclo em ${this.nome(c.selecaoId)}`,
        `${motivo}. Foram ${c.jogos} jogos, com ${c.vitorias} vitórias, ${c.empates} empates e ${c.derrotas} derrotas.`,
        true,
      );
    }
  }

  // metas e avaliação
  /** Entre quantos a federação espera terminar um torneio (1 = campeã). */
  alvo(c: ContratoSelecao, lista?: string[]): number {
    const l = lista
        ? [...lista].sort((a, b) => this.s.st.times[b].elo - this.s.st.times[a].elo)
        : this.s.ranking().map((x) => x.id),
      r = l.indexOf(c.selecaoId) + 1;
    let n = r <= 2 ? 2 : 4;
    while (n < r) n *= 2;
    return Math.max(1, c.termos.meta === 'leve' ? n * 2 : c.termos.meta === 'ousada' ? n / 2 : n);
  }
  textoAlvo(n: number): string {
    return n <= 1
      ? 'ser campeã'
      : n === 2
        ? 'chegar à final'
        : n === 4
          ? 'chegar à semifinal'
          : n === 8
            ? 'chegar às quartas de final'
            : n === 16
              ? 'chegar às oitavas de final'
              : n <= 32
                ? 'passar da fase de grupos'
                : 'se classificar para o torneio e competir';
  }
  textoMeta(c: ContratoSelecao): string {
    return `Meta no próximo grande torneio: ${this.textoAlvo(this.alvo(c))}.`;
  }
  private mudar(c: ContratoSelecao, v: number) {
    c.confianca = clamp(c.confianca + v, 0, 100);
  }
  aposJogo(p: Partida) {
    const c = this.st.atual,
      eu = this.meuId;
    if (!c || !eu) return;
    const casa = p.mandanteId === eu,
      adv = casa ? p.visitanteId : p.mandanteId,
      saldo = (p.placar![0] - p.placar![1]) * (casa ? 1 : -1),
      t = this.s.st.times,
      dif = (t[eu].elo - t[adv].elo) / 200,
      amist = p.competicaoId === 'sel-amistoso' ? 0.5 : 1;
    c.jogos++;
    if (saldo > 0) c.vitorias++;
    else if (saldo === 0) c.empates++;
    else c.derrotas++;
    this.mudar(
      c,
      (saldo > 0
        ? Math.max(1.5, A.vitoria - dif * 2)
        : saldo === 0
          ? A.empate - dif * 2
          : Math.min(-1.5, A.derrota - dif * 2)) * amist,
    );
    if (c.confianca < A.demissao) {
      this.e.gestor.reputacao = clamp(this.e.gestor.reputacao - 2, 1, 100);
      this.terminar('A federação perdeu a paciência com os resultados', false);
    }
  }
  aposEliminatoria(t: TorneioSelecoes, passaram: string[]) {
    const c = this.st.atual,
      eu = this.meuId;
    if (
      !c ||
      !eu ||
      !(
        t.vivos?.includes(eu) ||
        passaram.includes(eu) ||
        t.grupos.some((g) => this.s.st.competicoes[g].clubes.includes(eu))
      )
    )
      return;
    const ok = passaram.includes(eu),
      rep = t.repescados?.includes(eu),
      destino = this.s.nome(this.s.regra(t.chave)?.para ?? 'sel-mundo', true);
    this.mudar(c, ok ? 14 : rep ? 2 : this.alvo(c) <= 16 ? -28 : -10);
    if (ok) this.e.gestor.reputacao = clamp(this.e.gestor.reputacao + 1, 1, 100);
    this.jogo.mensagem(
      'diretoria',
      ok ? `Classificados: ${destino}!` : rep ? 'Vamos para a repescagem' : `Fora: ${destino}`,
      ok
        ? `${this.nome(eu)} está em ${destino}. A federação comemora com você.`
        : rep
          ? 'A vaga ainda é possível: a repescagem é em março.'
          : `${this.nome(eu)} não se classificou. A federação vai cobrar.`,
      true,
    );
  }
  aposGrupos(t: TorneioSelecoes) {
    const eu = this.meuId;
    if (!eu || !t.grupos.some((g) => this.s.st.competicoes[g].clubes.includes(eu))) return;
    const ok = t.vivos!.includes(eu);
    this.jogo.mensagem(
      'diretoria',
      ok ? 'Passamos da fase de grupos' : 'Eliminados na fase de grupos',
      ok
        ? `${this.nome(eu)} está no mata-mata: ${this.s.nome(t.chave, true)}. Empate vai para os pênaltis.`
        : `${this.nome(eu)} ficou pelo caminho: ${this.s.nome(t.chave, true)}.`,
      true,
    );
  }
  fimDeTorneio(t: TorneioSelecoes) {
    const c = this.st.atual,
      eu = this.meuId,
      r = this.s.regra(t.chave)!;
    if (!c || !eu) return;
    const todos = t.grupos.flatMap((g) => this.s.st.competicoes[g].clubes);
    if (!todos.includes(eu)) return;
    const fases = t.fases.filter((f) =>
      f.partidas.some((id) => {
        const p = this.s.st.partidas.find((x) => x.id === id);
        return p?.mandanteId === eu || p?.visitanteId === eu;
      }),
    ).length;
    if (r.final && !fases) return;
    const campea = t.campeao === eu,
      n = campea ? 1 : fases ? 2 ** (t.fases.length - fases + 1) : (r.times ?? 64),
      alvo = this.alvo(c, todos),
      g = this.e.gestor,
      passos = Math.log2(alvo) - Math.log2(n);
    this.mudar(c, clamp(passos * 12 + (passos >= 0 ? 8 : 0), -45, 40));
    const bonus = (A.repPorMeta as Record<string, number>)[c.termos.meta];
    if (passos >= 0) g.reputacao = clamp(g.reputacao + bonus, 1, 100);
    if (campea) {
      g.titulos.push({ temporada: this.e.temporada, competicaoId: t.chave, clubeId: eu });
      g.reputacao = clamp(
        g.reputacao + ((A.repTitulo as Record<string, number>)[t.chave] ?? A.repTitulo.outros),
        1,
        100,
      );
    }
    this.jogo.mensagem(
      'diretoria',
      campea
        ? `CAMPEÕES: ${this.s.nome(t.chave, true)}!`
        : `Balanço: ${this.s.nome(t.chave, true)}`,
      `A meta era ${this.textoAlvo(alvo)}. ${campea ? `${this.nome(eu)} é campeã e o país inteiro sabe o seu nome.` : passos >= 0 ? 'Meta cumprida. A federação está satisfeita e outras seleções reparam no seu nome.' : 'A meta não foi cumprida.'}`,
      true,
    );
    if (c.confianca < A.demissao)
      this.terminar('A federação decidiu trocar o comando depois do torneio', false);
  }
}
