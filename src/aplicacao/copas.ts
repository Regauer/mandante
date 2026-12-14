/** Copas em mata-mata: sorteio das fases, pênaltis, prêmios e campeão. */
import copasJson from '../../dados/copas.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { disputaPenaltis, separarPrimeiraFase, sortearConfrontos, type RegraCopa } from '../nucleo/competicoes/copa';
import type { EstadoCopa, Partida } from '../nucleo/entidades/tipos';
import { diaDe } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';

export const REGRAS_COPAS = copasJson.copas as RegraCopa[];

export class Copas {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }

  /** Regras fixas (dados/copas.json) e as que vieram do pacote (mata-mata dos estaduais). */
  regras(): RegraCopa[] { return [...REGRAS_COPAS, ...((this.e.regrasCopas ?? []) as RegraCopa[])]; }

  regra(id: string) { return this.regras().find((r) => r.id === id) ?? null; }

  /** Cria as copas da temporada (chamado junto com o calendário). */
  iniciar() {
    this.e.copas = {};
    for (const r of this.regras()) {
      if (r.gatilho === 'grupos') continue;
      const pelosEstaduais = r.vagasEstaduais && this.e.vagasCopaBrasil?.temporada === this.e.temporada ? this.e.vagasCopaBrasil.clubes : null;
      if (pelosEstaduais) { this.abrir(r, this.jogo.ordemCopaBrasil(r.pais ?? 'BRA', pelosEstaduais)); continue; }
      const ordenados = Object.values(this.e.clubes)
        .filter((c) => (this.e.competicoes[c.divisaoId]?.nivel ?? 99) <= (r.nivelMaximo ?? 99))
        .filter((c) => !r.pais || (this.e.competicoes[c.divisaoId]?.pais ?? 'BRA') === r.pais)
        .sort((a, b) => b.reputacao - a.reputacao).map((c) => c.id);
      this.abrir(r, ordenados);
    }
  }

  /** Abre uma copa criada durante a temporada (Mundial, Intercontinental). */
  abrirAgora(r: RegraCopa, ordenados: string[]) { this.e.copas = this.e.copas ?? {}; this.abrir(r, ordenados); }

  /** Abre a copa com os participantes dados. Ajusta a fase inicial para fechar o chaveamento em potência de 2. */
  private abrir(r: RegraCopa, ordenados: string[]) {
    const L = r.fases.length;
    const pot2 = (n: number) => n > 0 && (n & (n - 1)) === 0;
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
      const classificados = grupos.flatMap((g) => this.jogo.tabela(g.id).slice(0, r.grupos!.classificados).map((l) => l.clubeId));
      this.e.copas = this.e.copas ?? {};
      this.abrir(r, classificados);
      const gid = this.e.gestor.clubeId;
      if (gid && r.estadual && grupos[0].clubes.includes(gid)) {
        const passou = classificados.includes(gid);
        this.jogo.mensagem('diretoria', passou ? `Classificados para o mata-mata do ${r.nomeCurto}!` : `Fora do mata-mata do ${r.nomeCurto}`,
          passou ? `O time ficou entre os ${r.grupos.classificados} primeiros. Agora é jogo único até a final do estadual.` : 'O time não passou da primeira fase do estadual. Sobra tempo para treinar e ajustar o elenco antes do Brasileiro.', passou);
      } else if (gid && r.continental && grupos.some((g) => g.clubes.includes(gid))) {
        const passou = classificados.includes(gid);
        this.jogo.mensagem('diretoria', passou ? `Classificados às oitavas da ${r.nomeCurto}!` : `Eliminados na fase de grupos da ${r.nomeCurto}`,
          passou ? 'O time ficou entre os dois primeiros do grupo. Agora é mata-mata em jogo único.' : 'O time não passou da fase de grupos. Foco total no Brasileiro.', true);
      } else if (gid && ids.has(this.jogo.clube(gid).divisaoId)) {
        this.jogo.mensagem('diretoria', classificados.includes(gid) ? `Classificados para o mata-mata da ${r.nomeCurto}!` : `Fim da linha na ${r.nomeCurto}`,
          classificados.includes(gid) ? 'O time passou da fase de grupos. Agora é mata-mata: quem chegar à semifinal sobe para a Série C.' : 'O time não passou da fase de grupos. A temporada nacional acabou; resta reforçar o elenco para o ano que vem.', true);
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
      const ids = fase ? fase.partidas.flatMap((id) => { const p = this.e.partidas.find((x) => x.id === id); return p ? [p.mandanteId, p.visitanteId] : []; }) : [];
      for (const id of ids.slice(0, r.acesso.vagas)) lista.push({ de: this.jogo.clube(id).divisaoId, para: r.acesso.para, clubeId: id });
    }
    return lista;
  }

  private dataFase(r: RegraCopa, i: number, clubes: string[]): number {
    let dia = diaDe(this.e.temporada, r.fases[i].data.mes, r.fases[i].data.dia);
    const set = new Set(clubes);
    // evita choque com rodada da liga no mesmo dia
    while (this.e.partidas.some((p) => p.dia === dia && (set.has(p.mandanteId) || set.has(p.visitanteId)))) dia++;
    return dia;
  }

  private criarFase(copa: EstadoCopa, r: RegraCopa, i: number, clubes: string[]) {
    const rng = criarRng(derivarSemente(this.e.semente, 'copa', copa.id, this.e.temporada, i));
    const pares: [string, string][] = r.semSorteio && i === (copa.faseInicial ?? 0) ? clubes.slice(0, clubes.length / 2).map((a, k) => [a, clubes[clubes.length - 1 - k]] as [string, string]) : sortearConfrontos(clubes, (id) => this.jogo.clube(id).reputacao, rng);
    const dia = this.dataFase(r, i, clubes);
    const partidas: Partida[] = pares.map(([m, v]) => ({ id: this.jogo.novoId('p'), competicaoId: copa.id, rodada: i + 1, dia, mandanteId: m, visitanteId: v, jogada: false, fase: r.fases[i].nome }));
    this.e.partidas.push(...partidas);
    this.e.partidas.sort((a, b) => a.dia - b.dia);
    copa.fases[i] = { nome: r.fases[i].nome, dia, partidas: partidas.map((p) => p.id) };
    copa.faseAtual = i;
    const gid = this.e.gestor.clubeId;
    const minha = partidas.find((p) => p.mandanteId === gid || p.visitanteId === gid);
    if (minha && i > 0) {
      const adv = this.jogo.clube(minha.mandanteId === gid ? minha.visitanteId : minha.mandanteId);
      this.jogo.mensagem('imprensa', `Sorteio: ${r.nomeCurto}, ${r.fases[i].nome}`, `O sorteio definiu: seu time enfrenta o ${adv.nome} ${minha.mandanteId === gid ? 'em casa' : 'fora'}. Jogo único; empate vai para os pênaltis.`, false);
    }
  }

  /** Força para os pênaltis: média dos 5 melhores cobradores e o melhor goleiro. */
  private forcaPenaltis(clubeId: string): [number, number] {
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
      const r = this.regra(copa.id)!;
      let [gm, gv] = p.placar;
      if (gm === gv) {
        const rng = criarRng(derivarSemente(this.e.semente, p.id, 'penaltis'));
        const [cm, gom] = this.forcaPenaltis(p.mandanteId);
        const [cv, gov] = this.forcaPenaltis(p.visitanteId);
        p.penaltis = disputaPenaltis(rng, cm, gom, cv, gov);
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
        this.jogo.mensagem('diretoria', prox ? `Classificados: ${prox}!` : `CAMPEÕES ${r.estadual ? 'DO' : 'DA'} ${(r.estadual ? r.nomeCurto : copa.nome).toUpperCase()}!`,
          prox ? `Vitória na ${r.fases[fase].nome}${p.penaltis ? ` nos pênaltis (${p.penaltis[0]} a ${p.penaltis[1]})` : ''}. O clube garantiu ${dinheiro(premio)} de premiação e está na ${prox}.`
            : `Que noite! O título ${r.estadual ? 'do' : 'da'} ${copa.nome} é nosso. Premiação de ${dinheiro(premio + r.premioCampeao)}.`, true);
        if (!prox) this.jogo.mudarConfianca(r.estadual ? 6 : 15);
      } else if (gid === perdedor) {
        this.jogo.mensagem('diretoria', `Eliminados ${r.estadual ? 'do' : 'da'} ${r.estadual ? r.nomeCurto : copa.nome}`, `O time caiu na ${r.fases[fase].nome}${p.penaltis ? ` nos pênaltis (${Math.min(...p.penaltis)} a ${Math.max(...p.penaltis)})` : ''}. ${r.estadual ? 'Agora é preparar o time para o Brasileiro.' : 'Foco total no campeonato.'}`, false);
        if (r.estadual && fase === r.fases.length - 1) this.jogo.mudarConfianca(-1);
      }
    }
    // fases completas?
    for (const copa of Object.values(this.e.copas ?? {})) {
      if (copa.campeao) continue;
      const fase = copa.fases[copa.faseAtual];
      if (!fase) continue;
      const jogos = fase.partidas.map((id) => this.e.partidas.find((p) => p.id === id)).filter(Boolean) as Partida[];
      if (jogos.length && jogos.every((p) => p.vencedorId)) {
        const r = this.regra(copa.id)!;
        const vencedores = jogos.map((p) => p.vencedorId!);
        if (vencedores.length === 1 && copa.faseAtual === r.fases.length - 1) {
          copa.campeao = vencedores[0];
          const final = jogos[0];
          copa.vice = final.vencedorId === final.mandanteId ? final.visitanteId : final.mandanteId;
          this.jogo.lancar(this.jogo.clube(copa.campeao), 'Premiação da copa', r.premioCampeao);
          if (copa.campeao === this.e.gestor.clubeId) this.e.gestor.titulos.push({ temporada: this.e.temporada, competicaoId: copa.id, clubeId: copa.campeao });
          else if (!r.estadual || this.e.competicoes[r.grupos?.prefixo ?? '']?.clubes.includes(this.e.gestor.clubeId ?? '') || ['RJ', 'SP', 'MG', 'RS'].includes(this.e.competicoes[r.grupos?.prefixo ?? '']?.estadual?.uf ?? '')) this.jogo.mensagem('imprensa', `${this.jogo.clube(copa.campeao).nomeCurto} é campeão ${r.estadual ? "do" : "da"} ${r.nomeCurto}`, `O ${this.jogo.clube(copa.campeao).nome} venceu o ${this.jogo.clube(copa.vice).nome} na final.`, false);
          continue;
        }
        const proximos = copa.faseAtual === (copa.faseInicial ?? 0) ? [...copa.diretos, ...vencedores] : vencedores;
        if (copa.faseAtual + 1 < r.fases.length) this.criarFase(copa, r, copa.faseAtual + 1, proximos);
      }
    }
  }

  /** Nome de exibição de qualquer competição (liga ou copa). */
  nome(id: string): string {
    return this.e.competicoes[id]?.nome ?? this.e.copas?.[id]?.nome ?? this.regra(id)?.nome ?? id;
  }
}
