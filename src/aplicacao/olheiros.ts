/** Olheiros do clube do gestor: missão, relatórios semanais e contratação. */
import { folhaSalarial } from '../nucleo/gerador/universo';
import { overall } from '../nucleo/entidades/overall';
import regrasJson from '../../dados/olheiros.json';
import { criarRng, hashString } from '../nucleo/aleatoriedade/rng';
import { NOME_POSICAO, type AchadoOlheiro, type Jogador, type Olheiro, type Posicao } from '../nucleo/entidades/tipos';
import { necessidades, notaCandidato, type Necessidade, type RegrasOlheiros } from '../nucleo/mercado/olheiro';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { dinheiro, type Jogo } from './jogo';

export const REGRAS_OLHEIROS = regrasJson as unknown as RegrasOlheiros;
const R = REGRAS_OLHEIROS;

/** Afrouxa o que o perfil exige: um pouco mais de idade, de preço e de dificuldade a cada volta. */
function abrir(p: RegrasOlheiros['perfis'][number], folga: number) { return folga ? { ...p, idade: [Math.max(16, p.idade[0] - folga * 2), p.idade[1] + folga * 2] as [number, number], difMax: p.difMax + folga, pesoPreco: Math.max(0, p.pesoPreco - folga * 0.3) } : p; }

export class Olheiros {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }

  /** Os olheiros do clube. Todo clube já tem um; quem troca de clube encontra o de lá. */
  lista(): Olheiro[] {
    const clube = this.jogo.clubeDoGestor(); if (!clube) return [];
    if (this.e.olheiros?.clubeId !== clube.id) {
      this.e.olheiros = { clubeId: clube.id, lista: [this.criar(clube.id, 0, this.nivelDaCasa())] };
      for (const o of this.e.olheiros.lista) this.procurar(o, this.nivel(o).inicio);
    }
    return this.e.olheiros.lista;
  }
  /** Mundo inventado: sem nomes conhecidos, todo olheiro rende bem mais; a diferença entre os níveis continua. */
  private get desconhecido() { return !!this.jogo.pacote.desconhecido; }
  private get dias() { return this.desconhecido ? R.desconhecido.dias : R.diasEntreRelatorios; }
  nivel(o: Olheiro) {
    const t = this.jogo.vivencia.talento('olheiro'), b = R.niveis[o.nivel - 1], n = t ? { ...b, achados: b.achados + t, erro: b.erro * (1 - 0.15 * t) } : b, D = R.desconhecido; if (!this.desconhecido) return n;
    return { ...n, achados: Math.ceil(n.achados * D.mais), inicio: Math.ceil(n.inicio * D.mais), erro: n.erro * D.erro, margem: Math.max(2, n.margem * D.margem), faro: Math.min(1, n.faro * D.faro), alcance: n.alcance === 'pais' ? 'continente' as const : 'mundo' as const };
  }
  private nivelDaCasa(): number { return 1 + R.nivelPorReputacao.filter((x) => this.jogo.clubeDoGestor()!.reputacao >= x).length; }

  private criar(clubeId: string, n: number, nivel: number): Olheiro {
    const p = this.jogo.pacote, chave = `${clubeId}:olheiro:${n}`, h = hashString(chave);
    const pessoa = n === 0 ? this.jogo.diretoria.pessoa('olheiro', clubeId) : { nome: `${p.nomes[h % p.nomes.length]} ${p.sobrenomes[(h >>> 8) % p.sobrenomes.length]}`, idade: 30 + (h % 30), semente: chave, cargo: 'Olheiro', feminino: false };
    return { id: chave, pessoa, nivel, posicao: 'auto', perfil: 'equilibrado', proximo: this.e.dia + this.dias, achados: [] };
  }

  /** O que o elenco mais precisa, na formação que você usa. */
  necessidades(): Necessidade[] {
    const c = this.jogo.clubeDoGestor(); if (!c) return [];
    return necessidades(this.jogo.elenco(c.id), vagasDaTatica(c.tatica).map((v) => v.pos), (j) => this.jogo.idade(j));
  }
  textoNecessidade(n: Necessidade): string {
    const p = NOME_POSICAO[n.posicao].toLowerCase();
    if (n.motivo === 'vazio') return `Falta um ${p} de origem no elenco`;
    if (n.motivo === 'semReserva') return `Não há reserva para ${p}`;
    if (n.motivo === 'idade') return `O ${p} titular já é veterano`;
    return n.atual < n.media - 1 ? `O ${p} titular está abaixo do time` : `Um ${p} melhor elevaria o time`;
  }

  /** Jogadores achados, os melhores primeiro, sem quem já veio ou saiu do mercado. */
  achados(): { j: Jogador; a: AchadoOlheiro; o: Olheiro }[] {
    const meu = this.e.gestor.clubeId;
    return this.lista().flatMap((o) => o.achados.map((a) => ({ a, o, j: this.e.jogadores[a.jogadorId] }))).filter((x) => x.j && x.j.clubeId !== meu && !x.j.emprestimo).sort((x, y) => y.a.dia - x.a.dia || y.a.nota - x.a.nota);
  }

  definirMissao(id: string, posicao: Posicao | 'auto', perfil: string) {
    const o = this.lista().find((x) => x.id === id); if (!o || (o.posicao === posicao && o.perfil === perfil)) return;
    o.posicao = posicao; o.perfil = perfil; o.achados = []; o.trocou = true;
    o.proximo = Math.min(o.proximo, this.e.dia + 2);
  }
  dispensar(id: string) { const l = this.lista(), o = l.find((x) => x.id === id), c = this.jogo.clubeDoGestor(); if (o && c) this.jogo.lancar(c, 'Olheiros', -this.nivel(o).salario); /* o mês dele é pago na saída */ this.e.olheiros!.lista = l.filter((x) => x.id !== id); }
  descartar(id: string) { for (const o of this.lista()) { if (o.achados.some((a) => a.jogadorId === id)) { o.achados = o.achados.filter((a) => a.jogadorId !== id); (o.descartados ??= []).push(id); } } }

  /** Um candidato de cada nível que aceita trabalhar em um clube deste tamanho. */
  candidatos(): { nivel: number; nome: string; salario: number }[] {
    const teto = Math.min(R.niveis.length, this.nivelDaCasa() + 1);
    return R.niveis.filter((n) => n.nivel <= teto && n.nivel >= teto - 2).map((n) => ({ nivel: n.nivel, nome: n.nome, salario: n.salario }));
  }
  contratar(nivel: number): { ok: boolean; motivo: string } {
    const l = this.lista(), clube = this.jogo.clubeDoGestor()!;
    if (l.length >= R.maximo) return { ok: false, motivo: `O clube comporta ${R.maximo} olheiros. Dispense um antes.` };
    if (!this.candidatos().some((c) => c.nivel === nivel)) return { ok: false, motivo: 'Esse olheiro não aceita trabalhar no seu clube agora.' };
    const n = (this.e.olheiros!.contratados = (this.e.olheiros!.contratados ?? 0) + 1), o = this.criar(clube.id, n, nivel);
    o.proximo = this.e.dia + 1; l.push(o);
    return { ok: true, motivo: `${o.pessoa.nome} começa amanhã. Salário: ${dinheiro(R.niveis[nivel - 1].salario)} por mês.` };
  }

  diario() {
    if (!this.e.gestor.clubeId) return;
    for (const o of this.lista()) {
      if (this.e.dia < o.proximo) continue;
      o.proximo = this.e.dia + this.dias;
      o.achados = o.achados.filter((a) => this.e.dia - a.dia < R.validade && this.e.jogadores[a.jogadorId]);
      const primeira = o.achados.length === 0 && !o.trocou; delete o.trocou; // mudar a missão não vale um novo relatório de chegada
      this.procurar(o, primeira ? this.nivel(o).inicio : this.nivel(o).achados); o.ultimo = { dia: this.e.dia, n: o.achados.filter((a) => a.dia === this.e.dia).length };
    }
  }
  /** Achados que o gestor ainda não viu. */
  novos(): number { const v = this.e.olheiros?.visto ?? -1; return this.lista0().reduce((s, o) => s + o.achados.filter((a) => a.dia > v).length, 0); }
  marcarVisto() { if (this.e.olheiros) this.e.olheiros.visto = this.e.dia; }
  custoMensal(): number { return this.e.gestor.clubeId ? this.lista().reduce((s, o) => s + this.nivel(o).salario, 0) : 0; }

  /** `folga`: quando já indicou todo mundo que serve de primeira, ele abre a busca aos poucos (nível, idade, preço e mais posições). Time forte esgotava a lista e o olheiro voltava sem ninguém. */
  private procurar(o: Olheiro, quantos: number, folga = 0) {
    const clube = this.jogo.clubeDoGestor()!, m = this.jogo.mercado, perfil = abrir(R.perfis.find((p) => p.id === o.perfil) ?? R.perfis[0], folga), nivel = this.nivel(o);
    if (perfil.joia) { this.procurarJoias(o, quantos, perfil); return; }
    if (this.desconhecido) this.procurarJoias(o, Math.ceil(quantos * R.desconhecido.joias), R.perfis.find((p) => p.joia)!);
    if (perfil.reserva) { this.procurarReservas(o, quantos, perfil); return; }
    const todas = this.necessidades(), foco = o.posicao === 'auto' ? todas.slice(0, 3 + folga * 3) : todas.filter((n) => n.posicao === o.posicao);
    if (!foco.length && o.posicao !== 'auto') foco.push({ posicao: o.posicao, urgencia: 1, motivo: 'fraco', atual: (todas[0]?.media ?? 60) - 4, media: todas[0]?.media ?? 60 });
    const rng = criarRng(hashString(`${o.id}:${this.e.dia}:${o.posicao}:${o.perfil}${folga || ''}`)), ja = new Set([...this.lista0().flatMap((x) => x.achados.map((a) => a.jogadorId)), ...(o.descartados ?? [])]);
    const cabe = Math.max(clube.financas.limiteFolha * 0.03, clube.financas.limiteFolha - folhaSalarial(this.jogo.elenco(clube.id))), verba = Math.max(0, this.jogo.verbaRestante()), porVaga = foco.map((n, i) => ({ n, q: Math.ceil(quantos * (foco.length === 1 ? 1 : [0.5, 0.3, 0.2][i] ?? 0.2)) })); let faltam = quantos; const talvez = this.talvez(perfil);
    for (const { n, q } of porVaga) {
      const alvo = Math.max(n.motivo === 'semReserva' ? n.media - 7 : n.atual, n.media - 9) - folga * 2, cand: { j: Jogador; nota: number }[] = [];
      for (const j of this.deFora(n.posicao)) {
        if (j.clubeId === clube.id || j.emprestimo || ja.has(j.id) || (j.posicao !== n.posicao && (j.secundarias[n.posicao] ?? 0) < 85)) continue;
        const geral = this.jogo.overallVisto(j, n.posicao); if (geral < alvo - 16 || geral > alvo + 22 || !talvez(j, geral, alvo)) continue;
        const nota = notaCandidato({ geral, potencial: (j.potEstimado[0] + j.potEstimado[1]) / 2, idade: this.jogo.idade(j), dificuldade: m.dificuldade(j).id, preco: j.clubeId ? m.valorVisto(j) : 0 }, alvo, verba, perfil);
        if (nota !== null) cand.push({ j, nota: nota + rng.normal(0, nivel.erro) - (j.contrato && j.contrato.salario * 1.1 > cabe ? 14 : 0) }); // salário que não cabe na folha: só se não houver outro
      }
      for (const c of cand.sort((a, b) => b.nota - a.nota).slice(0, Math.min(q, faltam))) { ja.add(c.j.id); faltam--; o.achados.push({ jogadorId: c.j.id, dia: this.e.dia, nota: Math.round(c.nota * 10) / 10, posicao: n.posicao, motivo: folga ? `Outras opções para ${NOME_POSICAO[n.posicao].toLowerCase()}` : o.posicao === 'auto' ? this.textoNecessidade(n) : `Você pediu um ${NOME_POSICAO[n.posicao].toLowerCase()}` }); }
    }
    o.achados = o.achados.slice(-(this.desconhecido ? R.desconhecido.guarda : R.maxAchados));
    if (faltam > 0 && folga < 4) this.procurar(o, faltam, folga + 1);
  }
  private separados: { dia: number; por: Map<Posicao, Jogador[]> } | null = null;
  /** Quem joga em cada posição, separado uma vez por dia: são mais de 30 mil jogadores e cada olheiro olha várias posições. */
  private deFora(p: Posicao): Jogador[] {
    if (this.separados?.dia !== this.e.dia) { const por = new Map<Posicao, Jogador[]>(), poe = (k: Posicao, j: Jogador) => { const l = por.get(k); if (l) l.push(j); else por.set(k, [j]); }; for (const j of Object.values(this.e.jogadores)) { poe(j.posicao, j); for (const k in j.secundarias) if (k !== j.posicao && j.secundarias[k as Posicao]! >= 85) poe(k as Posicao, j); } this.separados = { dia: this.e.dia, por }; }
    return this.separados.por.get(p) ?? [];
  }
  /** Conta rápida antes da cara: idade e nível já dizem que não serve. */
  private talvez(p: RegrasOlheiros['perfis'][number]) { return (j: Jogador, geral: number, alvo: number) => notaCandidato({ geral, potencial: (j.potEstimado[0] + j.potEstimado[1]) / 2, idade: this.jogo.idade(j), dificuldade: 0, preco: 0 }, alvo, 1, p) !== null; }
  /** Posições em que o reserva mais destoa: quem é titular, quem entra no lugar dele e quanto falta. Sem reserva vem primeiro. */
  reservas(): { posicao: Posicao; titular: number; hoje: Jogador | null; atual: number }[] {
    const c = this.jogo.clubeDoGestor(); if (!c) return []; const vagas = vagasDaTatica(c.tatica).map((v) => v.pos), el = this.jogo.elenco(c.id).filter((j) => j.lesaoDias < 60);
    return [...new Set(vagas)].map((posicao) => { const l = el.filter((j) => j.posicao === posicao || (j.secundarias[posicao] ?? 0) >= 85).map((j) => ({ j, g: Math.round(overall(j, posicao)) })).sort((a, b) => b.g - a.g), n = vagas.filter((p) => p === posicao).length, r = l[n]; return { posicao, titular: l[n - 1]?.g ?? 0, hoje: r?.j ?? null, atual: r ? Math.max(r.g, Math.round(this.jogo.overallVisto(r.j, posicao))) : 0 }; }).filter((x) => x.titular > 0).sort((a, b) => b.titular - b.atual - (a.titular - a.atual));
  }
  /** Reserva: um pouco abaixo do titular, melhor que o reserva de hoje quando ele destoa, e que aceite o banco. Sem ninguém assim, a busca baixa o nível, nunca traz quem não toparia. */
  private procurarReservas(o: Olheiro, quantos: number, perfil: RegrasOlheiros['perfis'][number], folga = 0) {
    const clube = this.jogo.clubeDoGestor()!, m = this.jogo.mercado, nivel = this.nivel(o), todas = this.reservas(), foco = o.posicao === 'auto' ? todas.slice(0, 3 + folga * 3) : todas.filter((x) => x.posicao === o.posicao), verba = Math.max(0, this.jogo.verbaRestante());
    const rng = criarRng(hashString(`${o.id}:reserva:${this.e.dia}:${o.posicao}`)), ja = new Set([...this.lista0().flatMap((x) => x.achados.map((a) => a.jogadorId)), ...(o.descartados ?? [])]); let faltam = quantos; const talvez = this.talvez(perfil);
    foco.forEach((v, i) => {
      const B = R.banco, piso = Math.max(Math.min(v.atual + 1, v.titular - B.perto), v.titular - B.longe) - folga * 2, teto = v.titular - B.abaixo, cand: { j: Jogador; nota: number }[] = [];
      const doTitular = Math.max(0, ...this.jogo.elenco(clube.id).filter((x) => x.posicao === v.posicao).map((x) => x.contrato?.salario ?? 0)), cabe = Math.max(doTitular * 0.8, (v.hoje?.contrato?.salario ?? 0) * 1.4); // ninguém paga salário de craque para o banco
      for (const j of this.deFora(v.posicao)) { if (j.clubeId === clube.id || j.emprestimo || ja.has(j.id) || j.posicao !== v.posicao) continue; const geral = this.jogo.overallVisto(j, v.posicao); if (geral < piso || geral > teto || !talvez(j, geral, piso) || (cabe > 0 && !folga && this.jogo.demandaSalarial(j, clube) > cabe)) continue; const dificuldade = m.dificuldade(j, 'reserva').id; if (dificuldade > B.aceita) continue; const idade = this.jogo.idade(j), nota = notaCandidato({ geral, potencial: (j.potEstimado[0] + j.potEstimado[1]) / 2, idade, dificuldade, preco: j.clubeId ? m.valorVisto(j) * B.preco : 0 }, piso, verba, perfil); if (nota !== null) cand.push({ j, nota: nota - Math.max(0, idade - B.idade) * B.porAno + rng.normal(0, nivel.erro) }); }
      const q = i === foco.length - 1 ? faltam : Math.ceil(quantos * ([0.5, 0.3][i] ?? 0.2)); for (const c of cand.sort((a, b) => b.nota - a.nota).slice(0, Math.min(q, faltam))) { ja.add(c.j.id); faltam--; o.achados.push({ jogadorId: c.j.id, dia: this.e.dia, nota: Math.round(c.nota * 10) / 10, posicao: v.posicao, motivo: `Reserva para ${NOME_POSICAO[v.posicao].toLowerCase()}: aceita o banco. Titular ${v.titular}${v.hoje ? `, reserva hoje ${v.atual}` : ', sem reserva hoje'}` }); }
    });
    o.achados = o.achados.slice(-(this.desconhecido ? R.desconhecido.guarda : R.maxAchados));
    if (faltam > 0 && folga < 4) this.procurarReservas(o, faltam, abrir(perfil, 1), folga + 1);
  }
  /**
   * Joias: jovens de teto alto que o clube consegue trazer, em qualquer posição ou só na pedida. O olheiro fraco viaja menos, deixa passar a maioria e se engana no teto;
   * o de elite vê o mundo todo e acerta quase sempre, e a faixa de potencial do jogador fica mais estreita depois do relatório dele.
   */
  private procurarJoias(o: Olheiro, quantos: number, perfil: RegrasOlheiros['perfis'][number], folga = 0) {
    const clube = this.jogo.clubeDoGestor()!, m = this.jogo.mercado, nivel = this.nivel(o), joia = perfil.joia!, comp = this.e.competicoes[clube.divisaoId], media = (this.necessidades()[0]?.media ?? 60) - folga * 2;
    const rng = criarRng(hashString(`${o.id}:joia:${this.e.dia}:${o.posicao}${folga || ''}`)), ja = new Set([...this.lista0().flatMap((x) => x.achados.map((a) => a.jogadorId)), ...(o.descartados ?? [])]), verba = Math.max(0, this.jogo.verbaRestante()), cand: { j: Jogador; nota: number; teto: number }[] = [];
    for (const j of Object.values(this.e.jogadores)) {
      const idade = this.jogo.idade(j); if (idade < perfil.idade[0] || idade > perfil.idade[1] || j.clubeId === clube.id || j.emprestimo || ja.has(j.id) || (o.posicao !== 'auto' && j.posicao !== o.posicao && (j.secundarias[o.posicao] ?? 0) < 85)) continue;
      const dele = j.clubeId ? this.e.competicoes[this.e.clubes[j.clubeId]?.divisaoId] : null;
      if (nivel.alcance !== 'mundo' && dele && (nivel.alcance === 'pais' ? (dele.pais ?? 'BRA') !== (comp?.pais ?? 'BRA') : this.jogo.confedDa(dele) !== this.jogo.confedDa(comp))) continue;
      const geral = this.jogo.overallVisto(j, j.posicao); if (j.ocultos.potencial + 3 * nivel.erro < media + joia.acimaDoTime) continue;
      if (!rng.chance(nivel.faro)) continue; // passou despercebido nesta semana
      const teto = Math.min(97, Math.max(geral, j.ocultos.potencial + rng.normal(0, nivel.erro))); if (teto < media + joia.acimaDoTime || teto - geral < joia.folga) continue;
      const nota = notaCandidato({ geral, potencial: teto, idade, dificuldade: m.dificuldade(j).id, preco: j.clubeId ? m.valorVisto(j) : 0 }, media, verba, perfil); if (nota !== null) cand.push({ j, nota, teto });
    }
    for (const c of cand.sort((a, b) => b.nota - a.nota).slice(0, quantos)) {
      const de = Math.round(Math.max(this.jogo.overallVisto(c.j, c.j.posicao), c.teto - nivel.margem / 2)), largura = c.j.potEstimado[1] - c.j.potEstimado[0]; if (nivel.margem < largura) c.j.potEstimado = [de, Math.min(99, Math.max(de, Math.round(c.teto + nivel.margem / 2)))];
      o.achados.push({ jogadorId: c.j.id, dia: this.e.dia, nota: Math.round(c.nota * 10) / 10, posicao: o.posicao === 'auto' ? c.j.posicao : o.posicao, motivo: 'Joias que o clube consegue trazer' });
    }
    o.achados = o.achados.slice(-(this.desconhecido ? R.desconhecido.guarda : R.maxAchados));
    const n = Math.min(quantos, cand.length); if (n < quantos && folga < 4) this.procurarJoias(o, quantos - n, abrir(perfil, 1), folga + 1);
  }
  private lista0(): Olheiro[] { return this.e.olheiros?.lista ?? []; }
}
