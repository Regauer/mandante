/** Vida do clube: clássicos e obras no estádio. */
import R from '../../dados/clube.json';
import { parRival, saoRivais } from '../nucleo/competicoes/classicos';
import type { Clube, Partida } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

export type OpcaoObra = (typeof R.obras.opcoes)[number];

export class VidaDoClube {
  private lista: Set<string> | null = null;

  constructor(private jogo: Jogo) {}
  private get e() {
    return this.jogo.estado;
  }

  // ---------------------------------------------------------------- clássicos
  rivais(a: Clube, b: Clube): boolean {
    this.lista ??= new Set((this.jogo.pacote.classicos ?? []).map(([x, y]) => parRival(x, y)));
    return saoRivais(a, b, this.lista, R.classico.diferencaMaxima);
  }

  classico(p: Partida): boolean {
    const m = this.e.clubes[p.mandanteId];
    const v = this.e.clubes[p.visitanteId];
    return !!m && !!v && this.rivais(m, v);
  }

  publicoDe(p: Partida): number {
    return this.classico(p) ? R.classico.publico : 1;
  }

  /** Efeito do clássico no grupo, na diretoria e no gestor. Devolve a experiência extra. */
  aposJogo(p: Partida) {
    const g = this.e.gestor,
      gid = g.clubeId;
    if (!gid || !p.placar || !this.classico(p)) return;
    const l = p.mandanteId === gid ? 0 : 1;
    const a = p.placar[l];
    const b = p.placar[1 - l];
    const adv = this.jogo.clube(l ? p.mandanteId : p.visitanteId);
    const c = (g.classicos ??= { v: 0, e: 0, d: 0 });
    if (a === b) {
      c.e++;
      return;
    }
    const venceu = a > b;
    const moral = venceu ? R.classico.moralVitoria : R.classico.moralDerrota;
    if (venceu) {
      c.v++;
      this.jogo.vivencia.ganhar(R.classico.xp);
    } else {
      c.d++;
    }
    for (const j of this.jogo.elenco(gid)) {
      j.moral = Math.max(0, Math.min(100, j.moral + moral));
    }
    this.jogo.mudarConfianca(venceu ? R.classico.confiancaVitoria : R.classico.confiancaDerrota);
    this.jogo.mensagem(
      'imprensa',
      venceu
        ? `O clássico é nosso: ${a} a ${b} no ${adv.nomeCurto}`
        : `Derrota no clássico: ${a} a ${b} para o ${adv.nomeCurto}`,
      venceu
        ? 'A torcida saiu cantando do estádio. O grupo ganhou moral e a diretoria gostou.'
        : 'Perder para o rival pesa mais. A torcida cobra resposta no próximo jogo.',
      false,
    );
  }

  // ---------------------------------------------------------------- obras no estádio
  /** Lugares que podem ser vendidos hoje (parte fica fechada durante a obra). */
  lugares(c: Clube): number {
    return c.obra
      ? Math.round(c.estadio.capacidade * (1 - R.obras.fechadoDuranteObra))
      : c.estadio.capacidade;
  }

  opcoesDeObra(c: Clube) {
    const porLugar = Math.max(
      R.obras.minimoPorLugar,
      c.precoIngresso * R.obras.custoPorLugarEmIngressos,
    );
    return R.obras.opcoes
      .map((o) => {
        const novos = Math.min(
          R.obras.capacidadeMaxima - c.estadio.capacidade,
          Math.round((c.estadio.capacidade * o.aumento) / 100) * 100,
        );
        return { ...o, novos, custo: Math.round((novos * porLugar) / 10000) * 10000 };
      })
      .filter((o) => o.novos >= 100);
  }

  /** Ocupação média nos últimos jogos em casa (0 a 1) e se vale a pena ampliar. */
  ocupacao(c: Clube) {
    const l = this.jogo
      .partidasDoClube(c.id)
      .filter((p) => p.jogada && p.mandanteId === c.id && p.publico)
      .slice(-6);
    if (!l.length) return null;
    const media = l.reduce((s, p) => s + p.publico!, 0) / l.length;
    const taxa = Math.min(1, media / this.lugares(c));
    return {
      publico: Math.round(media),
      taxa,
      jogos: l.length,
      valeAPena: taxa >= R.obras.ocupacaoParaRecomendar,
    };
  }

  construir(id: string): { ok: boolean; motivo: string } {
    const c = this.jogo.clubeDoGestor();
    if (!c) return { ok: false, motivo: 'Sem clube.' };
    if (c.obra) return { ok: false, motivo: 'O estádio já está em obras.' };
    const o = this.opcoesDeObra(c).find((x) => x.id === id);
    if (!o) return { ok: false, motivo: 'Essa obra não cabe no estádio.' };
    if (o.custo > c.financas.saldo) return { ok: false, motivo: 'O caixa não comporta essa obra.' };
    this.jogo.lancar(c, 'Obras no estádio', -o.custo);
    c.obra = { nome: o.nome, lugares: o.novos, inicio: this.e.dia, fim: this.e.dia + o.dias };
    return {
      ok: true,
      motivo: `Obra iniciada: ${o.novos.toLocaleString('pt-BR')} lugares a mais em ${o.dias} dias.`,
    };
  }

  diario() {
    for (const c of Object.values(this.e.clubes)) {
      if (c.obra && this.e.dia >= c.obra.fim) {
        c.estadio.capacidade += c.obra.lugares;
        delete c.obra;
        if (c.id === this.e.gestor.clubeId) {
          this.jogo.mensagem(
            'diretoria',
            'Obra entregue!',
            `O ${c.estadio.nome} agora recebe ${c.estadio.capacidade.toLocaleString('pt-BR')} torcedores.`,
            true,
          );
        }
      }
    }
  }
}
