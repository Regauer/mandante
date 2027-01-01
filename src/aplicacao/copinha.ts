/** Torneio de juniores de janeiro: mata-mata de 32 clubes do país com o time da sua base (dados/base.json, copinha). */
import regras from '../../dados/base.json';
import { clamp, criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Copinha, JogoDaCopinha } from '../nucleo/entidades/tipos';
import { diaDe } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';

const R = regras.copinha, S = regras.sub20;
export const FASES_COPINHA = ['Primeira fase', 'Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'];

export class TorneioDeBase {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  get atual(): Copinha | null { return this.e.copinha ?? null; }
  nome(curto = false) { return this.jogo.nomeCopa('copinha', curto) === 'copinha' ? (curto ? 'Juniores' : 'Copa de Juniores') : this.jogo.nomeCopa('copinha', curto); }
  dias(): number[] { return R.dias.map((d) => diaDe(this.e.temporada, 1, d)); }

  diario() {
    const i = this.dias().indexOf(this.e.dia); if (i < 0 || !this.e.gestor.clubeId) return;
    if (i === 0) this.abrir(); const c = this.e.copinha; if (c?.temporada === this.e.temporada && c.fases.length === i && !c.campeao) this.jogar(c, i);
  }
  private abrir() {
    const gid = this.e.gestor.clubeId!, pais = this.jogo.paisDo(gid), rng = criarRng(derivarSemente(this.e.semente, 'copinha', this.e.temporada)), l = Object.values(this.e.clubes).filter((c) => c.id !== gid && this.jogo.paisDo(c.id) === pais).sort((a, b) => b.nivelBase - a.nivelBase);
    const outros = [...l.slice(0, 22), ...rng.shuffle(l.slice(22)).slice(0, R.times)].slice(0, R.times - 1); if (outros.length < R.times - 1) return;
    this.e.copinha = { temporada: this.e.temporada, vivos: rng.shuffle([gid, ...outros.map((c) => c.id)]), fases: [] };
  }
  /** Força do time de juniores: a base de verdade no seu clube, o nível da estrutura nos outros. */
  private forca(id: string): number { const l = this.jogo.base(); if (id !== this.e.gestor.clubeId || l.length < 3) return S.base + this.jogo.clube(id).nivelBase * S.porNivel; const t = l.map((j) => overall(j)).sort((a, b) => b - a).slice(0, 8); return t.reduce((a, b) => a + b, 0) / t.length; }
  private jogar(c: Copinha, i: number) {
    const gid = this.e.gestor.clubeId!, rng = criarRng(derivarSemente(this.e.semente, 'copinha', this.e.temporada, i)), jogos: JogoDaCopinha[] = [], gols = (m: number) => { let g = 0, p = Math.exp(-m), s = p; const u = rng.next(); while (u > s && g < 8) { g++; p *= m / g; s += p; } return g; };
    for (let k = 0; k + 1 < c.vivos.length; k += 2) {
      const [a, b] = [c.vivos[k], c.vivos[k + 1]], d = clamp((this.forca(a) - this.forca(b)) / 14, -1, 1), placar: [number, number] = [gols(1.45 * Math.exp(d * 0.7)), gols(1.45 * Math.exp(-d * 0.7))], j: JogoDaCopinha = { a, b, placar };
      if (placar[0] === placar[1]) { const passa = rng.chance(0.5 + d * 0.12); j.penaltis = passa ? [5, rng.int(2, 4)] : [rng.int(2, 4), 5]; } jogos.push(j);
    }
    const venceu = (j: JogoDaCopinha) => ((j.penaltis ?? j.placar)[0] > (j.penaltis ?? j.placar)[1] ? j.a : j.b); c.fases.push(jogos); c.vivos = jogos.map(venceu); if (c.vivos.length === 1) c.campeao = c.vivos[0];
    const meu = jogos.find((j) => j.a === gid || j.b === gid); if (meu) this.contar(meu, i, venceu(meu) === gid, rng);
  }
  private contar(j: JogoDaCopinha, i: number, passou: boolean, rng: ReturnType<typeof criarRng>) {
    const gid = this.e.gestor.clubeId!, eu = j.a === gid ? 0 : 1, adv = this.jogo.clube(eu ? j.a : j.b), l = this.jogo.base(), clube = this.jogo.clube(gid), peso = (p: string) => (({ GOL: 0.01, ZAG: 0.4, LD: 0.4, LE: 0.4, VOL: 0.6, MC: 1.2, MEI: 2.4, PD: 2.8, PE: 2.8, ATA: 3.6 }) as Record<string, number>)[p] ?? 1;
    const autores: string[] = []; for (let g = 0; g < j.placar[eu]; g++) if (l.length && rng.chance(R.golDosSeus)) { const a = rng.weighted(l, (x) => peso(x.posicao) * (0.4 + overall(x) / 60)); (a.sub20 ??= { jogos: 0, gols: 0, assist: 0, notaSoma: 0 }).gols++; autores.push(a.id); }
    j.gols = autores; this.jogo.vidaDaBase.rodagem(R.conhecer); const placar = `${j.placar[eu]} a ${j.placar[1 - eu]}${j.penaltis ? `, ${j.penaltis[eu]} a ${j.penaltis[1 - eu]} nos pênaltis` : ''}`, heroi = autores[0] ? l.find((x) => x.id === autores[0])!.apelido : null, campeao = passou && i === R.dias.length - 1;
    if (passou) this.jogo.lancar(clube, 'Premiação da copa', campeao ? R.premioCampeao : R.premioPorFase);
    this.jogo.mensagem('comissao', campeao ? `Os garotos são campeões: ${this.nome(true)}!` : `${this.nome(true)}: ${passou ? 'passamos' : 'eliminados'}`, `${placar} contra o ${adv.nomeCurto} ${/s de/.test(FASES_COPINHA[i]) ? 'nas' : 'na'} ${FASES_COPINHA[i].toLowerCase()}.${heroi ? ` Gol de ${heroi}.` : ''}${campeao ? ` Prêmio de ${dinheiro(R.premioCampeao)}, e o país inteiro anotou os nomes.` : ''}`, campeao || i >= 3);
    if (campeao) { this.e.gestor.reputacao = Math.min(100, this.e.gestor.reputacao + R.fama); this.jogo.memoria.soma('copinhas'); this.jogo.memoria.guardar({ tipo: 'titulo', titulo: 'Campeões na base', texto: this.nome(), clubeId: gid, peso: 9 }); this.jogo.memoria.conferir(); }
  }
}
