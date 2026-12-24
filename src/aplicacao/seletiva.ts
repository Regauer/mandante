/** Caminho de quem não tem divisão nacional: estadual e seletiva regional valem vaga na Série D. */
import R from '../../dados/clube.json';
import type { Competicao } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

const REGRA = R.seletiva;

export class Seletiva {
  constructor(private jogo: Jogo) {}
  private get e() {
    return this.jogo.estado;
  }
  grupos(): Competicao[] {
    return this.deCopa('seletiva');
  }
  private deCopa(de: string) {
    return Object.values(this.e.competicoes)
      .filter((c) => c.grupo?.de === de)
      .sort((a, b) => a.id.localeCompare(b.id));
  }
  participa(clubeId: string): boolean {
    return this.e.competicoes[this.e.clubes[clubeId]?.divisaoId]?.grupo?.de === 'seletiva';
  }
  private uf(clubeId: string): string {
    return this.jogo.estadualDo(clubeId)?.estadual?.uf ?? this.jogo.clube(clubeId).cidade.slice(-2);
  }

  /** Melhores campanhas estaduais de clubes sem divisão: primeiro quem foi mais longe no mata-mata, depois os pontos por jogo. */
  campanhas(): { id: string; estadual: string; uf: string; classificado: boolean; nota: number }[] {
    const sem = new Set(this.grupos().flatMap((g) => g.clubes)),
      porUf = new Map<string, number>();
    return Object.values(this.e.competicoes)
      .filter((c) => c.estadual)
      .flatMap((c) => {
        const copa = this.e.copas?.[c.estadual!.copa],
          passam = this.jogo.copas.regra(c.estadual!.copa)?.grupos?.classificados ?? 0;
        return this.jogo.tabela(c.id).map((l, i) => {
          const fases = (copa?.fases ?? []).filter((f) =>
            f.partidas.some((id) => {
              const p = this.e.partidas.find((x) => x.id === id);
              return p?.mandanteId === l.clubeId || p?.visitanteId === l.clubeId;
            }),
          ).length;
          return {
            id: l.clubeId,
            estadual: c.nomeCurto,
            uf: c.estadual!.uf,
            classificado: i < passam,
            nota:
              (copa?.campeao === l.clubeId ? 100 : 0) +
              (i < passam ? 10 + fases * 3 : 0) +
              (l.jogos ? l.pontos / l.jogos : 0),
          };
        });
      })
      .filter((x) => sem.has(x.id) && x.classificado)
      .sort((a, b) => b.nota - a.nota)
      .filter((x) => {
        const n = porUf.get(x.uf) ?? 0;
        porUf.set(x.uf, n + 1);
        return n < REGRA.maximoPorEstado;
      });
  }

  /** Quem sobe e quem cai ao fim da temporada. Se um campeão de grupo já tinha vaga pelo estadual, ela passa para a campanha seguinte. */
  definir() {
    const grupos = this.grupos();
    if (!grupos.length) return;
    const sobem = grupos.flatMap((g) =>
      this.jogo
        .tabela(g.id)
        .slice(0, REGRA.pelosGrupos)
        .map((l) => l.clubeId),
    );
    for (const c of this.campanhas()) {
      if (sobem.length >= grupos.length * REGRA.pelosGrupos + REGRA.peloEstadual) break;
      if (!sobem.includes(c.id)) sobem.push(c.id);
    }
    const caem = this.deCopa('serie-d')
      .map((g) => this.jogo.tabela(g.id).at(-1)!)
      .sort((a, b) => a.pontos - b.pontos || a.saldo - b.saldo)
      .slice(0, sobem.length)
      .map((l) => l.clubeId);
    this.e.seletiva = { temporada: this.e.temporada, sobem: sobem.slice(0, caem.length), caem };
  }

  /** Troca os clubes de divisão, deixando cada um no grupo que já tem gente do seu estado. */
  virar() {
    const t = this.e.seletiva;
    if (!t || t.temporada !== this.e.temporada) return;
    const pares = (ids: string[], vagas: string[]) => {
      for (const id of ids) {
        const uf = this.uf(id),
          destino = [...vagas].sort((a, b) => this.vizinhos(b, uf) - this.vizinhos(a, uf))[0];
        if (!destino) return;
        vagas.splice(vagas.indexOf(destino), 1);
        this.jogo.moverClube(id, this.jogo.clube(id).divisaoId, destino);
      }
    };
    const deD = t.caem.map((id) => this.jogo.clube(id).divisaoId),
      deS = t.sobem.map((id) => this.jogo.clube(id).divisaoId);
    pares(t.sobem, deD);
    pares(t.caem, deS);
  }
  private vizinhos(compId: string, uf: string): number {
    return this.e.competicoes[compId].clubes.filter((id) => this.uf(id) === uf).length;
  }

  /** Avisa o gestor quando os estaduais acabam. */
  diario() {
    const gid = this.e.gestor.clubeId,
      a = (this.e.gestor.avisos ??= {});
    if (!gid || !this.participa(gid) || a.seletiva === this.e.temporada) return;
    const estaduais = Object.values(this.e.competicoes).filter((c) => c.estadual);
    if (!estaduais.length || estaduais.some((c) => !this.e.copas?.[c.estadual!.copa]?.campeao))
      return;
    a.seletiva = this.e.temporada;
    const l = this.campanhas(),
      pos = l.findIndex((c) => c.id === gid) + 1,
      dentro = pos > 0 && pos <= REGRA.peloEstadual;
    this.jogo.mensagem(
      'diretoria',
      dentro ? 'Vaga na Série D pelo estadual!' : 'A Série D ainda está aberta',
      dentro
        ? `A campanha no estadual foi a ${pos}ª melhor entre os clubes sem divisão. O clube joga a Série D no ano que vem. A seletiva do segundo semestre serve para preparar o elenco.`
        : `${pos ? `A campanha no estadual foi a ${pos}ª melhor entre os clubes sem divisão, e só as ${REGRA.peloEstadual} primeiras valem vaga.` : 'O time não passou da primeira fase do estadual.'} O campeão de cada grupo da seletiva também sobe.`,
      true,
    );
  }
}
