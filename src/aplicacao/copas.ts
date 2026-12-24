/** Copas em mata-mata: sorteio das fases, pênaltis, prêmios e campeão. */
import { pausasDeSelecoes } from './selecoes';
import copasJson from '../../dados/copas.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import {
  disputaPenaltis,
  separarPrimeiraFase,
  sortearConfrontos,
  type RegraCopa,
} from '../nucleo/competicoes/copa';
import type { EstadoCopa, Partida } from '../nucleo/entidades/tipos';
import { diaDe } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';

export const REGRAS_COPAS = copasJson.copas as RegraCopa[];

export class Copas {
  constructor(private jogo: Jogo) {}
  private fixas?: RegraCopa[];
  private get e() {
    return this.jogo.estado;
  }

  /** Regras fixas (dados/copas.json) e as que vieram do pacote (mata-mata dos estaduais). */
  regras(): RegraCopa[] {
    this.fixas ??= REGRAS_COPAS.map((r) => ({
      ...r,
      nome: this.jogo.nomeCopa(r.id),
      nomeCurto: this.jogo.nomeCopa(r.id, true),
    }));
    return [...this.fixas, ...((this.e.regrasCopas ?? []) as RegraCopa[])];
  }

  regra(id: string) {
    return this.regras().find((r) => r.id === id) ?? null;
  }

  /** Cria as copas da temporada (chamado junto com o calendário). */
  iniciar() {
    this.e.copas = {};
    for (const r of this.regras()) {
      if (r.gatilho === 'grupos') continue;
      const pelosEstaduais =
        r.vagasEstaduais && this.e.vagasCopaBrasil?.temporada === this.e.temporada
          ? this.e.vagasCopaBrasil.clubes
          : null;
      if (pelosEstaduais) {
        this.abrir(r, this.jogo.ordemCopaBrasil(r.pais ?? 'BRA', pelosEstaduais));
        continue;
      }
      const ordenados = Object.values(this.e.clubes)
        .filter((c) => (this.e.competicoes[c.divisaoId]?.nivel ?? 99) <= (r.nivelMaximo ?? 99))
        .filter((c) => !r.pais || (this.e.competicoes[c.divisaoId]?.pais ?? 'BRA') === r.pais)
        .sort((a, b) => b.reputacao - a.reputacao)
        .map((c) => c.id);
      if (r.preliminar && ordenados.length < 8) continue;
      this.abrir(r, ordenados);
    }
  }

  /** Abre uma copa criada durante a temporada (Mundial, Intercontinental). */
  abrirAgora(r: RegraCopa, ordenados: string[]) {
    this.e.copas = this.e.copas ?? {};
    this.abrir(r, ordenados);
  }

  /** Abre a copa com os participantes dados. Ajusta a fase inicial para fechar o chaveamento em potência de 2. */
  private abrir(r: RegraCopa, ordenados: string[]) {
    const L = r.fases.length;
    const pot2 = (n: number) => n > 0 && (n & (n - 1)) === 0;
    if (r.preliminar) {
      let alvo = 1;
      while (alvo * 2 <= Math.min(ordenados.length, 2 ** (L - 1))) alvo *= 2;
      const inicio = L - 1 - Math.log2(alvo),
        lista = ordenados.slice(0, alvo * 2),
        sobra = lista.length - alvo;
      if (sobra > 0) {
        const diretos = lista.slice(0, alvo - sobra),
          copa: EstadoCopa = {
            id: r.id,
            nome: r.nome,
            temporada: this.e.temporada,
            faseAtual: inicio,
            faseInicial: inicio,
            diretos,
            vivos: [...lista],
            fases: [],
          };
        this.e.copas![r.id] = copa;
        this.criarFase(copa, r, inicio, lista.slice(diretos.length));
        return;
      }
    }
    const { diretos, jogam } = separarPrimeiraFase(ordenados, r.entramDireto);
    if (
      r.entramDireto > 0 &&
      pot2(jogam.length / 2 + diretos.length) &&
      jogam.length / 2 + diretos.length === 2 ** (L - 1)
    ) {
      const copa: EstadoCopa = {
        id: r.id,
        nome: r.nome,
        temporada: this.e.temporada,
        faseAtual: 0,
        diretos,
        vivos: [...ordenados],
        fases: [],
      };
      this.e.copas![r.id] = copa;
      this.criarFase(copa, r, 0, jogam);
      return;
    }
    let P = 1;
    while (P * 2 <= Math.min(ordenados.length, 2 ** L)) P *= 2;
    const lista = ordenados.slice(0, P);
    const inicio = L - Math.log2(P);
    const copa: EstadoCopa = {
      id: r.id,
      nome: r.nome,
      temporada: this.e.temporada,
      faseAtual: inicio,
      faseInicial: inicio,
      diretos: [],
      vivos: [...lista],
      fases: [],
    };
    this.e.copas![r.id] = copa;
    this.criarFase(copa, r, inicio, lista);
  }

  /** Copas que nascem depois de uma fase de grupos (mata-mata da Série D). */
  verificarGatilhos() {
    for (const r of this.regras()) {
      if (r.gatilho !== 'grupos' || !r.grupos || this.e.copas?.[r.id]) continue;
      const grupos = Object.values(this.e.competicoes).filter((c) =>
        r.estadual ? c.id === r.grupos!.prefixo : c.id.startsWith(r.grupos!.prefixo),
      );
      if (!grupos.length) continue;
      const ids = new Set(grupos.map((g) => g.id));
      if (this.e.partidas.some((p) => ids.has(p.competicaoId) && !p.jogada)) continue;
      const classificados = grupos.flatMap((g) =>
        this.jogo
          .tabela(g.id)
          .slice(0, r.grupos!.classificados)
          .map((l) => l.clubeId),
      );
      this.e.copas = this.e.copas ?? {};
      this.abrir(r, classificados);
      const gid = this.e.gestor.clubeId;
      if (gid && r.estadual && grupos[0].clubes.includes(gid)) {
        const passou = classificados.includes(gid);
        this.jogo.mensagem(
          'diretoria',
          passou
            ? `Classificados para o mata-mata do ${r.nomeCurto}!`
            : `Fora do mata-mata do ${r.nomeCurto}`,
          passou
            ? `O time ficou entre os ${r.grupos.classificados} primeiros. Agora é jogo único até a final do estadual.`
            : 'O time não passou da primeira fase do estadual. Sobra tempo para treinar e ajustar o elenco antes do Brasileiro.',
          passou,
        );
      } else if (gid && r.continental && grupos.some((g) => g.clubes.includes(gid))) {
        const passou = classificados.includes(gid);
        this.jogo.mensagem(
          'diretoria',
          !passou
            ? `Eliminados na primeira fase da ${r.nomeCurto}`
            : classificados.indexOf(gid) < r.entramDireto || !r.entramDireto
              ? `Classificados às oitavas da ${r.nomeCurto}!`
              : `Na repescagem da ${r.nomeCurto}!`,
          !passou
            ? 'O time não passou da primeira fase. Foco total na liga.'
            : !r.entramDireto
              ? 'O time ficou entre os dois primeiros do grupo. Agora é mata-mata em jogo único.'
              : classificados.indexOf(gid) < r.entramDireto
                ? `O time ficou entre os ${r.entramDireto} primeiros e pulou a repescagem. Agora é mata-mata em jogo único.`
                : 'O time ficou entre o 9º e o 24º lugar e joga a repescagem por uma vaga nas oitavas.',
          true,
        );
      } else if (gid && ids.has(this.jogo.clube(gid).divisaoId)) {
        this.jogo.mensagem(
          'diretoria',
          classificados.includes(gid)
            ? `Classificados para o mata-mata da ${r.nomeCurto}!`
            : `Fim da linha na ${r.nomeCurto}`,
          classificados.includes(gid)
            ? 'O time passou da fase de grupos. Agora é mata-mata: quem chegar à semifinal sobe para a Série C.'
            : 'O time não passou da fase de grupos. A temporada nacional acabou; resta reforçar o elenco para o ano que vem.',
          true,
        );
      }
    }
  }

  /** Clubes que sobem pela copa (semifinalistas da Série D), se a copa já chegou lá. */
  acessosPorCopa(): { de: string; para: string; clubeId: string }[] {
    const lista: { de: string; para: string; clubeId: string }[] = [];
    for (const r of this.regras()) {
      const copa = this.e.copas?.[r.id];
      if (!r.acesso || !copa) continue;
      const fase = copa.fases[r.fases.length - Math.log2(r.acesso.vagas)];
      const ids = fase
        ? fase.partidas.flatMap((id) => {
            const p = this.e.partidas.find((x) => x.id === id);
            return p ? [p.mandanteId, p.visitanteId] : [];
          })
        : [];
      for (const id of ids.slice(0, r.acesso.vagas))
        lista.push({ de: this.jogo.clube(id).divisaoId, para: r.acesso.para, clubeId: id });
    }
    return lista;
  }

  private dataFase(r: RegraCopa, i: number, clubes: string[]): number {
    let dia = diaDe(this.e.temporada, r.fases[i].data.mes, r.fases[i].data.dia);
    const set = new Set(clubes);
    while (
      this.e.partidas.some(
        (p) => p.dia === dia && (set.has(p.mandanteId) || set.has(p.visitanteId)),
      )
    )
      dia++;
    return dia;
  }

  /** Cada confronto tem o seu dia: o mais perto da data da fase em que os dois times tenham descanso (3 dias de um jogo para o outro). */
  private dataDoJogo(base: number, a: string, b: string): number {
    const dias = this.e.partidas
      .filter(
        (p) =>
          Math.abs(p.dia - base) < 16 &&
          [p.mandanteId, p.visitanteId].some((x) => x === a || x === b),
      )
      .map((p) => p.dia);
    let melhor = base,
      nota = -Infinity;
    for (let k = -3; k <= 10; k++) {
      const dia = base + k;
      if (dia <= this.e.dia + 2) continue;
      const folga = Math.min(3, ...dias.map((d) => Math.abs(d - dia))),
        n = folga * 100 - Math.abs(k);
      if (n > nota) {
        nota = n;
        melhor = dia;
      }
    }
    return melhor;
  }

  /** Três dias entre um jogo e outro do mesmo time: quem muda é o jogo de liga ou estadual, o mais perto possível da data e fora das datas de seleções. */
  separarDatas(so?: Set<string>) {
    for (let volta = 0; volta < 4; volta++) if (!this.umaPassada(so)) break;
  }
  private umaPassada(so?: Set<string>): number {
    let mudou = 0;
    const pausas = new Map<string, [number, number][]>(),
      pausa = (id: string) => {
        const f = this.jogo.confedDa(this.e.competicoes[id]) ?? '';
        return pausas.get(f) ?? pausas.set(f, pausasDeSelecoes(this.e.temporada, f)).get(f)!;
      };
    const porClube = new Map<string, Partida[]>();
    for (const p of this.e.partidas)
      for (const c of [p.mandanteId, p.visitanteId])
        (porClube.get(c) ?? porClube.set(c, []).get(c)!).push(p);
    for (const p of this.e.partidas) {
      const comp = this.e.competicoes[p.competicaoId];
      if (
        p.jogada ||
        !comp ||
        (comp.continental && !pausa(p.competicaoId).some(([a, b]) => p.dia >= a && p.dia <= b)) ||
        (so && !so.has(p.mandanteId) && !so.has(p.visitanteId))
      )
        continue;
      const outros = [...porClube.get(p.mandanteId)!, ...porClube.get(p.visitanteId)!]
          .filter((x) => x !== p)
          .map((x) => x.dia),
        folga = (d: number) => Math.min(3, ...outros.map((x) => Math.abs(x - d)));
      const fora = pausa(p.competicaoId),
        livre = (d: number) => !fora.some(([a, b]) => d >= a && d <= b),
        naPausa = !livre(p.dia); // data de seleções é sagrada: nem final de estadual entra
      if (folga(p.dia) >= 3 && !naPausa) continue;
      const dia = [
        1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9, 10, -10, 11, -11, 12, -12,
        13, 14,
      ]
        .map((k) => p.dia + k)
        .filter((d) => d > this.e.dia && d < this.e.calendario.fimTemporada && livre(d))
        .sort((a, b) => folga(b) - folga(a))[0];
      if (dia !== undefined && (naPausa || folga(dia) > folga(p.dia))) {
        p.dia = dia;
        mudou++;
      }
    }
    this.e.partidas.sort((a, b) => a.dia - b.dia);
    return mudou;
  }

  private criarFase(copa: EstadoCopa, r: RegraCopa, i: number, clubes: string[]) {
    const rng = criarRng(derivarSemente(this.e.semente, 'copa', copa.id, this.e.temporada, i));
    const pares: [string, string][] =
      r.semSorteio && i === (copa.faseInicial ?? 0) && clubes.length > 2
        ? clubes
            .slice(0, clubes.length / 2)
            .map((a, k) => [a, clubes[clubes.length - 1 - k]] as [string, string])
        : sortearConfrontos(clubes, (id) => this.jogo.clube(id).reputacao, rng);
    const base = this.dataFase(r, i, clubes);
    const partidas: Partida[] = pares.map(([m, v]) => ({
      id: this.jogo.novoId('p'),
      competicaoId: copa.id,
      rodada: i + 1,
      dia: this.dataDoJogo(base, m, v),
      mandanteId: m,
      visitanteId: v,
      jogada: false,
      fase: r.fases[i].nome,
    }));
    const dia = Math.min(...partidas.map((p) => p.dia));
    this.e.partidas.push(...partidas);
    this.e.partidas.sort((a, b) => a.dia - b.dia);
    copa.fases[i] = { nome: r.fases[i].nome, dia, partidas: partidas.map((p) => p.id) };
    copa.faseAtual = i;
    if (this.e.partidas[0].jogada) this.separarDatas(new Set(clubes));
    const gid = this.e.gestor.clubeId;
    const minha = partidas.find((p) => p.mandanteId === gid || p.visitanteId === gid);
    if (minha && i > 0) {
      const adv = this.jogo.clube(minha.mandanteId === gid ? minha.visitanteId : minha.mandanteId);
      this.jogo.mensagem(
        'imprensa',
        `Sorteio: ${r.nomeCurto}, ${r.fases[i].nome}`,
        `O sorteio definiu: seu time enfrenta o ${adv.nome} ${minha.mandanteId === gid ? 'em casa' : 'fora'}. Jogo único; empate vai para os pênaltis.`,
        false,
      );
    }
  }

  /** Força para os pênaltis: média dos 5 melhores cobradores e o melhor goleiro. */
  forcaPenaltis(clubeId: string): [number, number] {
    const elenco = this.jogo.elenco(clubeId).filter((j) => j.lesaoDias <= 0);
    const cob = elenco
      .filter((j) => j.posicao !== 'GOL')
      .map((j) => (j.atr.finalizacao + j.atr.compostura + j.atr.bolasParadas) / 3)
      .sort((a, b) => b - a)
      .slice(0, 5);
    const gol = Math.max(
      30,
      ...elenco
        .filter((j) => j.posicao === 'GOL')
        .map((j) => (j.atr.defesaPenaltis + j.atr.reflexos) / 2),
    );
    return [cob.reduce((s, v) => s + v, 0) / Math.max(1, cob.length), gol];
  }

  /** Depois dos jogos do dia: decide quem avança, paga prêmios e sorteia a próxima fase. */
  aposJogos(lista: Partida[]) {
    for (const p of lista) {
      const copa = this.e.copas?.[p.competicaoId];
      if (!copa || !p.placar || p.vencedorId) continue;
      const r = this.regra(copa.id)!;
      let [gm, gv] = p.placar;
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
        this.jogo.mensagem(
          'diretoria',
          prox
            ? `Classificados: ${prox}!`
            : `CAMPEÕES ${r.estadual ? 'DO' : 'DA'} ${(r.estadual ? r.nomeCurto : copa.nome).toUpperCase()}!`,
          prox
            ? `Vitória na ${r.fases[fase].nome}${p.penaltis ? ` nos pênaltis (${p.penaltis[0]} a ${p.penaltis[1]})` : ''}. O clube garantiu ${dinheiro(premio)} de premiação e está na ${prox}.`
            : `Que noite! O título ${r.estadual ? 'do' : 'da'} ${copa.nome} é nosso. Premiação de ${dinheiro(premio + r.premioCampeao)}.`,
          true,
        );
        if (!prox) this.jogo.mudarConfianca(r.estadual ? 6 : 15);
      } else if (gid === perdedor) {
        this.jogo.mensagem(
          'diretoria',
          `Eliminados ${r.estadual ? 'do' : 'da'} ${r.estadual ? r.nomeCurto : copa.nome}`,
          `O time caiu na ${r.fases[fase].nome}${p.penaltis ? ` nos pênaltis (${Math.min(...p.penaltis)} a ${Math.max(...p.penaltis)})` : ''}. ${r.estadual ? 'Agora é preparar o time para o Brasileiro.' : 'Foco total no campeonato.'}`,
          false,
        );
        if (r.estadual && fase === r.fases.length - 1) this.jogo.mudarConfianca(-1);
      }
    }
    for (const copa of Object.values(this.e.copas ?? {})) {
      if (copa.campeao) continue;
      const fase = copa.fases[copa.faseAtual];
      if (!fase) continue;
      const jogos = fase.partidas
        .map((id) => this.e.partidas.find((p) => p.id === id))
        .filter(Boolean) as Partida[];
      if (jogos.length && jogos.every((p) => p.vencedorId)) {
        const r = this.regra(copa.id)!;
        const vencedores = jogos.map((p) => p.vencedorId!);
        if (vencedores.length === 1 && copa.faseAtual === r.fases.length - 1) {
          copa.campeao = vencedores[0];
          const final = jogos[0];
          copa.vice = final.vencedorId === final.mandanteId ? final.visitanteId : final.mandanteId;
          this.jogo.lancar(this.jogo.clube(copa.campeao), 'Premiação da copa', r.premioCampeao);
          if (copa.campeao === this.e.gestor.clubeId)
            this.e.gestor.titulos.push({
              temporada: this.e.temporada,
              competicaoId: copa.id,
              clubeId: copa.campeao,
            });
          else if (
            r.preliminar
              ? r.pais ===
                (this.jogo.clubeDoGestor()
                  ? (this.jogo.competicaoDoClube(this.e.gestor.clubeId!).pais ?? 'BRA')
                  : '')
              : !r.estadual ||
                this.e.competicoes[r.grupos?.prefixo ?? '']?.clubes.includes(
                  this.e.gestor.clubeId ?? '',
                ) ||
                ['RJ', 'SP', 'MG', 'RS'].includes(
                  this.e.competicoes[r.grupos?.prefixo ?? '']?.estadual?.uf ?? '',
                )
          )
            this.jogo.mensagem(
              'imprensa',
              `${this.jogo.clube(copa.campeao).nomeCurto} é campeão ${r.estadual ? 'do' : 'da'} ${r.nomeCurto}`,
              `O ${this.jogo.clube(copa.campeao).nome} venceu o ${this.jogo.clube(copa.vice).nome} na final.`,
              false,
            );
          continue;
        }
        const proximos =
          copa.faseAtual === (copa.faseInicial ?? 0)
            ? [...copa.diretos, ...vencedores]
            : vencedores;
        if (copa.faseAtual + 1 < r.fases.length)
          this.criarFase(copa, r, copa.faseAtual + 1, proximos);
      }
    }
  }

  /** Nome de exibição de qualquer competição (liga ou copa). */
  nome(id: string): string {
    return (
      this.e.competicoes[id]?.nome ??
      this.e.copas?.[id]?.nome ??
      this.regra(id)?.nome ??
      (this.jogo.selecoes.regra(id.split(':')[0]) ? this.jogo.selecoes.nome(id) : id)
    );
  }
}
