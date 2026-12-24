/** Olheiros do clube do gestor: missão, relatórios semanais e contratação. */
import regrasJson from '../../dados/olheiros.json';
import { criarRng, hashString } from '../nucleo/aleatoriedade/rng';
import {
  NOME_POSICAO,
  type AchadoOlheiro,
  type Jogador,
  type Olheiro,
  type Posicao,
} from '../nucleo/entidades/tipos';
import {
  necessidades,
  notaCandidato,
  type Necessidade,
  type RegrasOlheiros,
} from '../nucleo/mercado/olheiro';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { dinheiro, type Jogo } from './jogo';

export const REGRAS_OLHEIROS = regrasJson as unknown as RegrasOlheiros;
const R = REGRAS_OLHEIROS;

export class Olheiros {
  constructor(private jogo: Jogo) {}
  private get e() {
    return this.jogo.estado;
  }

  /** Os olheiros do clube. Todo clube já tem um; quem troca de clube encontra o de lá. */
  lista(): Olheiro[] {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return [];
    if (this.e.olheiros?.clubeId !== clube.id) {
      this.e.olheiros = { clubeId: clube.id, lista: [this.criar(clube.id, 0, this.nivelDaCasa())] };
      for (const o of this.e.olheiros.lista) {
        this.procurar(o, R.niveis[o.nivel - 1].inicio);
      }
    }
    return this.e.olheiros.lista;
  }

  nivel(o: Olheiro) {
    return R.niveis[o.nivel - 1];
  }

  private nivelDaCasa(): number {
    return 1 + R.nivelPorReputacao.filter((x) => this.jogo.clubeDoGestor()!.reputacao >= x).length;
  }

  private criar(clubeId: string, n: number, nivel: number): Olheiro {
    const p = this.jogo.pacote;
    const chave = `${clubeId}:olheiro:${n}`;
    const h = hashString(chave);
    const pessoa =
      n === 0
        ? this.jogo.diretoria.pessoa('olheiro', clubeId)
        : {
            nome: `${p.nomes[h % p.nomes.length]} ${p.sobrenomes[(h >>> 8) % p.sobrenomes.length]}`,
            idade: 30 + (h % 30),
            semente: chave,
            cargo: 'Olheiro',
            feminino: false,
          };
    return {
      id: chave,
      pessoa,
      nivel,
      posicao: 'auto',
      perfil: 'equilibrado',
      proximo: this.e.dia + R.diasEntreRelatorios,
      achados: [],
    };
  }

  /** O que o elenco mais precisa, na formação que você usa. */
  necessidades(): Necessidade[] {
    const c = this.jogo.clubeDoGestor();
    if (!c) return [];
    return necessidades(
      this.jogo.elenco(c.id),
      vagasDaTatica(c.tatica).map((v) => v.pos),
      (j) => this.jogo.idade(j),
    );
  }

  textoNecessidade(n: Necessidade): string {
    const p = NOME_POSICAO[n.posicao].toLowerCase();
    if (n.motivo === 'vazio') return `Falta um ${p} de origem no elenco`;
    if (n.motivo === 'semReserva') return `Não há reserva para ${p}`;
    if (n.motivo === 'idade') return `O ${p} titular já é veterano`;
    return n.atual < n.media - 1
      ? `O ${p} titular está abaixo do time`
      : `Um ${p} melhor elevaria o time`;
  }

  /** Jogadores achados, os melhores primeiro, sem quem já veio ou saiu do mercado. */
  achados(): { j: Jogador; a: AchadoOlheiro; o: Olheiro }[] {
    const meu = this.e.gestor.clubeId;
    return this.lista()
      .flatMap((o) => o.achados.map((a) => ({ a, o, j: this.e.jogadores[a.jogadorId] })))
      .filter((x) => x.j && x.j.clubeId !== meu && !x.j.emprestimo)
      .sort((x, y) => y.a.dia - x.a.dia || y.a.nota - x.a.nota);
  }

  definirMissao(id: string, posicao: Posicao | 'auto', perfil: string) {
    const o = this.lista().find((x) => x.id === id);
    if (!o || (o.posicao === posicao && o.perfil === perfil)) return;
    o.posicao = posicao;
    o.perfil = perfil;
    o.achados = [];
    o.proximo = Math.min(o.proximo, this.e.dia + 2);
  }

  dispensar(id: string) {
    const l = this.lista();
    this.e.olheiros!.lista = l.filter((x) => x.id !== id);
  }

  descartar(id: string) {
    for (const o of this.lista()) {
      if (o.achados.some((a) => a.jogadorId === id)) {
        o.achados = o.achados.filter((a) => a.jogadorId !== id);
        (o.descartados ??= []).push(id);
      }
    }
  }

  /** Um candidato de cada nível que aceita trabalhar em um clube deste tamanho. */
  candidatos(): { nivel: number; nome: string; salario: number }[] {
    const teto = Math.min(R.niveis.length, this.nivelDaCasa() + 1);
    return R.niveis
      .filter((n) => n.nivel <= teto && n.nivel >= teto - 2)
      .map((n) => ({
        nivel: n.nivel,
        nome: n.nome,
        salario: n.salario,
      }));
  }

  contratar(nivel: number): { ok: boolean; motivo: string } {
    const l = this.lista(),
      clube = this.jogo.clubeDoGestor()!;
    if (l.length >= R.maximo) {
      return { ok: false, motivo: `O clube comporta ${R.maximo} olheiros. Dispense um antes.` };
    }
    if (!this.candidatos().some((c) => c.nivel === nivel)) {
      return { ok: false, motivo: 'Esse olheiro não aceita trabalhar no seu clube agora.' };
    }
    const n = (this.e.olheiros!.contratados = (this.e.olheiros!.contratados ?? 0) + 1);
    const o = this.criar(clube.id, n, nivel);
    o.proximo = this.e.dia + 1;
    l.push(o);
    return {
      ok: true,
      motivo: `${o.pessoa.nome} começa amanhã. Salário: ${dinheiro(R.niveis[nivel - 1].salario)} por mês.`,
    };
  }

  diario() {
    if (!this.e.gestor.clubeId) return;
    for (const o of this.lista()) {
      if (this.e.dia < o.proximo) continue;
      o.proximo = this.e.dia + R.diasEntreRelatorios;
      o.achados = o.achados.filter(
        (a) => this.e.dia - a.dia < R.validade && this.e.jogadores[a.jogadorId],
      );
      const primeira = o.achados.length === 0;
      this.procurar(o, primeira ? this.nivel(o).inicio : this.nivel(o).achados);
    }
  }

  /** Achados que o gestor ainda não viu. */
  novos(): number {
    const v = this.e.olheiros?.visto ?? -1;
    return this.lista0().reduce((s, o) => s + o.achados.filter((a) => a.dia > v).length, 0);
  }

  marcarVisto() {
    if (this.e.olheiros) this.e.olheiros.visto = this.e.dia;
  }

  custoMensal(): number {
    return this.e.gestor.clubeId ? this.lista().reduce((s, o) => s + this.nivel(o).salario, 0) : 0;
  }

  private procurar(o: Olheiro, quantos: number) {
    const clube = this.jogo.clubeDoGestor()!;
    const m = this.jogo.mercado;
    const perfil = R.perfis.find((p) => p.id === o.perfil) ?? R.perfis[0];
    const nivel = this.nivel(o);
    const todas = this.necessidades();
    const foco =
      o.posicao === 'auto' ? todas.slice(0, 3) : todas.filter((n) => n.posicao === o.posicao);
    if (!foco.length && o.posicao !== 'auto') {
      foco.push({
        posicao: o.posicao,
        urgencia: 1,
        motivo: 'fraco',
        atual: (todas[0]?.media ?? 60) - 4,
        media: todas[0]?.media ?? 60,
      });
    }
    const rng = criarRng(hashString(`${o.id}:${this.e.dia}:${o.posicao}:${o.perfil}`));
    const ja = new Set([
      ...this.lista0().flatMap((x) => x.achados.map((a) => a.jogadorId)),
      ...(o.descartados ?? []),
    ]);
    const verba = Math.max(0, this.jogo.verbaRestante());
    const porVaga = foco.map((n, i) => ({
      n,
      q: Math.ceil(quantos * (foco.length === 1 ? 1 : [0.5, 0.3, 0.2][i])),
    }));
    let faltam = quantos;
    for (const { n, q } of porVaga) {
      const alvo = Math.max(n.motivo === 'semReserva' ? n.media - 7 : n.atual, n.media - 9);
      const cand: { j: Jogador; nota: number }[] = [];
      for (const j of Object.values(this.e.jogadores)) {
        if (
          j.clubeId === clube.id ||
          j.emprestimo ||
          ja.has(j.id) ||
          (j.posicao !== n.posicao && (j.secundarias[n.posicao] ?? 0) < 85)
        ) {
          continue;
        }
        const geral = this.jogo.overallVisto(j);
        if (geral < alvo - 16 || geral > alvo + 22) continue;
        const nota = notaCandidato(
          {
            geral,
            potencial: (j.potEstimado[0] + j.potEstimado[1]) / 2,
            idade: this.jogo.idade(j),
            dificuldade: m.dificuldade(j).id,
            preco: j.clubeId ? m.valorVisto(j) : 0,
          },
          alvo,
          verba,
          perfil,
        );
        if (nota !== null) cand.push({ j, nota: nota + rng.normal(0, nivel.erro) });
      }
      for (const c of cand.sort((a, b) => b.nota - a.nota).slice(0, Math.min(q, faltam))) {
        ja.add(c.j.id);
        faltam--;
        o.achados.push({
          jogadorId: c.j.id,
          dia: this.e.dia,
          nota: Math.round(c.nota * 10) / 10,
          posicao: n.posicao,
          motivo:
            o.posicao === 'auto'
              ? this.textoNecessidade(n)
              : `Você pediu um ${NOME_POSICAO[n.posicao].toLowerCase()}`,
        });
      }
    }
    o.achados = o.achados.slice(-R.maxAchados);
  }

  private lista0(): Olheiro[] {
    return this.e.olheiros?.lista ?? [];
  }
}
