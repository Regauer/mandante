/** Copas regionais do Brasil (Nordeste, Sul-Sudeste e Verde): vagas pelos estaduais do ano anterior, grupos e mata-mata (dados/regionais.json). */
import dados from '../../dados/regionais.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import type { Jogo } from './jogo';

export const REGIONAIS = dados.copas;

export class Regionais {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }

  /** Clubes de um estado, do melhor ao pior: pelo estadual do ano passado ou, na primeira temporada, pela fama. */
  private doEstado(uf: string): string[] {
    const comp = Object.values(this.e.competicoes).find((c) => c.estadual?.uf === uf); if (!comp) return [];
    const guardado = this.e.vagasRegionais?.temporada === this.e.temporada ? this.e.vagasRegionais.porUf[uf] : undefined, resto = [...comp.clubes].sort((a, b) => this.jogo.clube(b).reputacao - this.jogo.clube(a).reputacao);
    return [...new Set([...(guardado ?? []), ...resto])].filter((id) => this.e.clubes[id]);
  }

  /** Cria as copas da temporada. Quem está em copa continental não joga a regional. */
  montar() {
    const fora = new Set(Object.values(this.e.competicoes).filter((c) => c.continental).flatMap((c) => c.clubes)), rng = criarRng(derivarSemente(this.e.semente, 'regionais', this.e.temporada));
    for (const r of REGIONAIS) {
      const por = r.ufs.map((uf) => ({ uf, l: this.doEstado(uf).filter((id) => !fora.has(id)) })), total = r.grupos * r.porGrupo, ids = por.flatMap(({ l }) => l.slice(0, r.porUf));
      for (let volta = 0; volta < 4 && ids.length < total; volta++) for (const uf of r.extras) { const x = por.find((p) => p.uf === uf)?.l.find((id) => !ids.includes(id)); if (x && ids.length < total) ids.push(x); }
      if (ids.length < total) continue;
      this.jogo.criarGruposCopa(rng, { regional: true, chave: r.chave, nome: this.jogo.nomeCopa(r.chave), curto: this.jogo.nomeCopa(r.chave, true), ids, nGrupos: r.grupos, porGrupo: r.porGrupo, turnos: 1, datas: dados.datas, diaSemana: 3, premioGrupo: r.premioGrupo, premioCampeao: r.premioCampeao, fases: r.fases, gid: this.e.gestor.clubeId });
    }
  }

  campeoes(): { clubeId: string; copa: string }[] { return REGIONAIS.flatMap((r) => { const c = this.e.copas?.[r.chave]?.campeao; return c ? [{ clubeId: c, copa: this.jogo.nomeCopa(r.chave, true) }] : []; }); }

  /** Fim de ano: campeão, vice e o resto da tabela de cada estadual. */
  guardar() {
    const porUf: Record<string, string[]> = {};
    for (const c of Object.values(this.e.competicoes)) if (c.estadual) { const copa = this.e.copas?.[c.estadual.copa]; porUf[c.estadual.uf] = [...new Set([copa?.campeao, copa?.vice, ...this.jogo.tabela(c.id).map((l) => l.clubeId)])].filter((x): x is string => !!x).slice(0, 8); }
    if (Object.keys(porUf).length) this.e.vagasRegionais = { temporada: this.e.temporada + 1, porUf };
  }
}
