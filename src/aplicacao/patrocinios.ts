/** Patrocínios do clube do gestor: camisa, material e nome do estádio. Propostas de níveis e jeitos diferentes, negociação sem sorteio e contratos por tempo. Substituem a receita fixa de patrocínio. */
import dados from '../../dados/patrocinios.json';
import { criarRng, derivarSemente, hashString } from '../nucleo/aleatoriedade/rng';
import type { Clube, ContratoPatrocinio, EspacoPatrocinio, OfertaPatrocinio, Partida } from '../nucleo/entidades/tipos';
import { patrocinioMensal } from '../nucleo/gerador/universo';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';

export interface Marca { id: string; nome: string; curto: string; ramo: string; nivel: string; cor: string; tinta: string; simbolo?: string; /** Desenho em 24 por 24: caminho e, se for outra, a cor. */ logo?: [string, string?][]; forma?: string; letra?: string; /** Frase de propaganda da marca. */ lema?: string }
export interface Espaco { id: EspacoPatrocinio; nome: string; parte: number; anos: [number, number] }
export interface TipoAcordo { id: string; nome: string; fixo: number; vitoria?: number; titulo?: number; luvas?: number; mais: string; menos: string }
export const ESPACOS = dados.espacos as unknown as Espaco[];
const MARCAS = new Map<string, Marca>([...dados.marcas, ...dados.material].map((m) => [m.id, m as unknown as Marca]));
export const marca = (id: string): Marca => MARCAS.get(id) ?? (dados.marcas[0] as unknown as Marca);
export const tipoDoAcordo = (id: string) => (dados.tipos as TipoAcordo[]).find((t) => t.id === id) ?? (dados.tipos[0] as TipoAcordo);
export const nivelDaMarca = (id: string) => dados.niveis.find((n) => n.id === marca(id).nivel)!;
const cem = (v: number) => { const p = v >= 1e6 ? 10000 : v >= 1e5 ? 5000 : v >= 20000 ? 1000 : 100; return Math.max(100, Math.round(v / p) * p); };

export class Patrocinios {
  constructor(private jogo: Jogo) {}
  /** O estado é do clube em que o gestor está: trocou de clube, começa de novo. */
  private get st() { const e = this.jogo.estado, id = e.gestor.clubeId!, era = e.patrocinios && e.patrocinios.clubeId !== id ? e.clubes[e.patrocinios.clubeId] : null; if (era?.estadio.original) { era.estadio.nome = era.estadio.original; delete era.estadio.original; } if (e.patrocinios?.clubeId !== id) e.patrocinios = { clubeId: id, contratos: [], ofertas: [], desde: e.dia, visto: {} }; return e.patrocinios!; }
  private get clube(): Clube { return this.jogo.clubeDoGestor()!; }
  get auto() { return !!this.st.auto; }
  deixarComDiretor(sim: boolean) { this.st.auto = sim || undefined; if (sim) this.diretorResolve(true); }
  contrato(e: EspacoPatrocinio): ContratoPatrocinio | undefined { return this.st.contratos.find((c) => c.espaco === e && c.fim >= this.jogo.estado.temporada); }
  contratos() { return this.st.contratos.filter((c) => c.fim >= this.jogo.estado.temporada); }
  ofertas(e?: EspacoPatrocinio) { return this.st.ofertas.filter((o) => !e || o.espaco === e); }
  /** Quem ainda está estudando o clube. */
  sondagens(e?: EspacoPatrocinio) { return (this.st.sondagens ?? []).filter((x) => !x.perdida && (!e || x.espaco === e)); }
  /** O que esta assinatura fecha: outras marcas neste espaço e as concorrentes do mesmo ramo nos outros. */
  fecha(o: OfertaPatrocinio): string[] { const r = marca(o.marca).ramo; return [...new Set([...this.sondagens().filter((x) => x.espaco === o.espaco || (o.espaco !== 'material' && marca(x.marca).ramo === r)).map((x) => x.marca), ...this.st.ofertas.filter((x) => x.espaco !== o.espaco && x.marca !== o.marca && o.espaco !== 'material' && marca(x.marca).ramo === r).map((x) => x.marca)])]; }
  /** Quanto custa sair do contrato agora. */
  multa(e: EspacoPatrocinio): number { const c = this.contrato(e); if (!c) return 0; const meses = Math.max(1, (c.fim - this.jogo.estado.temporada) * 12 + this.jogo.mesesRestantesTemporada()); return cem(this.paga(c) * Math.min(dados.rescisao.meses, meses * dados.rescisao.parte)); }
  rescindir(e: EspacoPatrocinio): { ok: boolean; motivo: string } {
    const c = this.contrato(e), v = this.multa(e); if (!c) return { ok: false, motivo: 'Este espaço está livre.' }; if (v > this.clube.financas.saldo) return { ok: false, motivo: `O caixa não cobre a multa de ${dinheiro(v)}.` };
    this.jogo.lancar(this.clube, 'Multa de patrocínio', -v); this.st.contratos = this.st.contratos.filter((x) => x !== c); if (e === 'estadio') this.batizar(null); delete this.st.visto[e]; return { ok: true, motivo: `Acordo com a ${marca(c.marca).nome} encerrado por ${dinheiro(v)}. O espaço está à venda.` };
  }
  /** Espaços sem dono hoje, ou cujo contrato acaba neste ano. */
  vagos() { return ESPACOS.filter((x) => { const c = this.contrato(x.id); return !c || (c.fim === this.jogo.estado.temporada && !c.depois && this.perto()); }); }
  private perto() { return this.jogo.estado.calendario.fimTemporada - this.jogo.estado.dia < 75; }
  /** Preço justo por mês de um espaço para o tamanho do clube hoje. */
  justo(e: Espaco): number { return patrocinioMensal(this.clube) * this.jogo.multDoGestor() * e.parte; }
  private divisao() { return this.jogo.estado.competicoes[this.clube.divisaoId]?.nivel ?? 1; }
  /** Quanto um contrato paga por mês hoje: quem caiu de divisão recebe menos. */
  paga(c: ContratoPatrocinio): number { return Math.round(c.mensal * (this.divisao() > c.nivel ? dados.rebaixado : 1)); }
  /** Receita do mês: contratos mais o pouco que rende um espaço vazio, com anúncios avulsos. */
  mensal(): number { return Math.round(ESPACOS.reduce((s, x) => { const c = this.contrato(x.id); return s + (c ? this.paga(c) : x.id === 'estadio' ? 0 : this.justo(x) * dados.vazio); }, 0)); }
  /** Quanto daria com todos os espaços vendidos pelo preço justo. */
  possivel(): number { return Math.round(ESPACOS.reduce((s, x) => s + this.justo(x), 0)); }

  private gerar(e: Espaco) {
    const s = this.st, dia = this.jogo.estado.dia, rng = criarRng(derivarSemente(this.jogo.estado.semente, 'patrocinio', this.clube.id, e.id, `${dia}`)), rep = this.clube.reputacao, tem = new Set([...this.contratos().map((c) => c.marca), ...s.ofertas.map((o) => o.marca)]), atual = this.contrato(e.id);
    const niveis = dados.niveis.filter((n) => rep >= n.reputacao), base = (e.id === 'material' ? dados.material : dados.marcas) as unknown as Marca[], possiveis = base.filter((m) => !tem.has(m.id) && niveis.some((n) => n.id === m.nivel)), tipos = rng.shuffle([...dados.tipos]) as TipoAcordo[];
    // clube grande quase não recebe proposta de marca da região
    const peso = (m: Marca) => (m.nivel === 'mundial' ? Math.max(0.2, (rep - 68) / 8) : m.nivel === 'nacional' ? 1.4 : rep > 70 ? 0.15 : rep > 55 ? 0.7 : 2.4);
    const lista: Marca[] = atual && !s.ofertas.some((o) => o.marca === atual.marca) ? [marca(atual.marca)] : [];
    while (lista.length < dados.ofertasPorEspaco && possiveis.length) { const m = rng.weighted(possiveis, peso); possiveis.splice(possiveis.indexOf(m), 1); lista.push(m); }
    lista.forEach((m, i) => {
      const t = tipos[i % tipos.length], n = nivelDaMarca(m.id), anos = rng.int(e.anos[0], e.anos[1]), cheio = this.justo(e) * n.vezes * rng.range(0.88, 1.03) * (1 + this.jogo.vivencia.talento('marqueteiro') * 0.03) * this.jogo.vivencia.traco('patrocinio') * (atual?.marca === m.id ? 1.05 : 1), mensal = cem(cheio * t.fixo);
      s.ofertas.push({ id: this.jogo.novoId('pt'), espaco: e.id, marca: m.id, tipo: t.id, mensal, anos, luvas: t.luvas ? cem(cheio * t.luvas * (0.7 + anos * 0.3)) : undefined, vitoria: t.vitoria ? cem(cheio * t.vitoria) : undefined, titulo: t.titulo ? cem(cheio * t.titulo) : undefined, teto: cem(mensal * rng.range(dados.teto[0], dados.teto[1])), paciencia: dados.paciencia, expira: dia + dados.validade, renova: atual?.marca === m.id || undefined });
    });
    // alguém maior ainda está decidindo: esperar pode valer mais, ou deixar o clube sem nada
    const S = dados.sondagens; s.sondagens = (s.sondagens ?? []).filter((x) => x.espaco !== e.id || x.perdida); if (!possiveis.length || !rng.chance(S.porEspaco)) return;
    const m = rng.weighted(possiveis, (x) => peso(x) * (x.nivel === 'mundial' ? 2 : x.nivel === 'nacional' ? 1.4 : 0.6)); s.sondagens.push({ id: this.jogo.novoId('ps'), espaco: e.id, marca: m.id, chega: dia + rng.int(S.dias[0], S.dias[1]), chance: rng.range(S.chance[0], S.chance[1]), vezes: rng.range(S.vezes[0], S.vezes[1]) });
  }
  /** Chegou o dia de a marca decidir: vira proposta, desiste, ou conta quanto ia pagar a quem já assinou com outra. */
  private decidem() {
    const s = this.st, dia = this.jogo.estado.dia, l = (s.sondagens ?? []).filter((x) => x.chega <= dia); if (!l.length) return; s.sondagens = s.sondagens!.filter((x) => x.chega > dia);
    const ult = this.jogo.partidasDoClube(this.clube.id).filter((p) => p.jogada && p.placar).slice(-5), saldo = ult.reduce((n, p) => n + Math.sign(p.placar![0] - p.placar![1]) * (p.mandanteId === this.clube.id ? 1 : -1), 0);
    for (const x of l) {
      const rng = criarRng(derivarSemente(this.jogo.estado.semente, 'sondagem', x.id)), e = ESPACOS.find((q) => q.id === x.espaco)!, m = marca(x.marca); if (!rng.chance(Math.min(0.95, x.chance + Math.sign(saldo) * dados.sondagens.boaFase))) { if (!x.perdida) this.jogo.mensagem('diretoria', `${m.nome} desistiu`, `A marca estudava ${e.nome.toLowerCase()}, mas não fez proposta.`, false); continue; }
      const mensal = cem(this.justo(e) * nivelDaMarca(x.marca).vezes * x.vezes * (1 + this.jogo.vivencia.talento('marqueteiro') * 0.03) * this.jogo.vivencia.traco('patrocinio'));
      if (x.perdida) { if (mensal > x.perdida.valor * 1.03) this.jogo.mensagem('imprensa', `${m.nome} ia pagar mais`, `Pretendia oferecer ${dinheiro(mensal)} por mês por ${e.nome.toLowerCase()}. Vocês fecharam antes com a ${marca(x.perdida.para).nome}, por ${dinheiro(x.perdida.valor)}.`, false); continue; }
      const anos = rng.int(e.anos[0], e.anos[1]); s.ofertas.push({ id: this.jogo.novoId('pt'), espaco: x.espaco, marca: x.marca, tipo: 'fixo', mensal, anos, teto: cem(mensal * rng.range(dados.teto[0], dados.teto[1])), paciencia: dados.paciencia, expira: dia + dados.validade });
      this.jogo.mensagem('diretoria', `${m.nome} fez proposta`, `A marca que estudava o clube decidiu: ${dinheiro(mensal)} por mês por ${e.nome.toLowerCase()}, até ${this.jogo.estado.temporada + anos - 1}.`, true);
    }
  }
  /** Chegou ao clube (ou abriu uma carreira de antes dos patrocínios): as primeiras propostas já estão na mesa. */
  abrir() { if (this.jogo.clubeDoGestor() && !this.st.contratos.length && !this.st.ofertas.length && !Object.keys(this.st.visto).length) this.diario(); }
  /** Todo dia: propostas vencem, novas chegam para o que está vago e o diretor resolve o que ficou esquecido. */
  diario() {
    if (!this.jogo.clubeDoGestor()) return; const s = this.st, dia = this.jogo.estado.dia; s.ofertas = s.ofertas.filter((o) => o.expira > dia); s.contratos = s.contratos.filter((c) => c.fim >= this.jogo.estado.temporada - 1); this.decidem();
    const novos = this.vagos().filter((x) => !s.ofertas.some((o) => o.espaco === x.id) && (s.visto[x.id] === undefined || dia - s.visto[x.id]! >= (x.id === 'estadio' ? dados.novasDoEstadio : dados.novasACada))); if (!novos.length) { this.diretorResolve(false); return; }
    for (const x of novos) { this.gerar(x); s.visto[x.id] = dia; } if (this.auto) { this.diretorResolve(true); return; }
    this.jogo.mensagem('diretoria', novos.length === 1 ? `Propostas para ${novos[0].nome.toLowerCase()}` : 'Marcas querem patrocinar o clube', `${novos.length === 1 ? 'Um espaço está' : `${novos.length} espaços estão`} à venda: ${novos.map((x) => x.nome.toLowerCase()).join(', ')}.\nAs propostas valem até ${formatarDataCurta(dia + dados.validade)}. Sem resposta, o diretor fecha com a melhor, por um pouco menos.`, dia - s.desde > 2);
  }
  /** O diretor fecha com a que mais paga quando as propostas estão para vencer, ou na hora se você deixou com ele. */
  private diretorResolve(ja: boolean) {
    const s = this.st, dia = this.jogo.estado.dia, feitos: string[] = [];
    for (const x of ESPACOS) { const l = s.ofertas.filter((o) => o.espaco === x.id); if (!l.length || (x.id === 'estadio' && !this.auto) || (!ja && Math.min(...l.map((o) => o.expira)) - dia > 1)) continue; const o = [...l].sort((a, b) => this.valorTotal(b) - this.valorTotal(a))[0]; o.mensal = cem(o.mensal * dados.descontoDoDiretor); const r = this.assinar(o.id); if (r.ok) feitos.push(`${x.nome.toLowerCase()} com a ${marca(o.marca).nome}, ${dinheiro(o.mensal)} por mês`); }
    if (feitos.length) this.jogo.mensagem('diretoria', 'O diretor fechou patrocínio', `${feitos.join('.\n')}.`, false);
  }
  /** Para comparar propostas: tudo que deve entrar por mês, contando um ano comum. */
  valorTotal(o: Pick<OfertaPatrocinio, 'mensal' | 'luvas' | 'vitoria' | 'anos'>): number { return o.mensal + (o.luvas ?? 0) / (o.anos * 12) + ((o.vitoria ?? 0) * 26) / 12; }
  assinar(id: string): { ok: boolean; motivo: string } {
    const s = this.st, o = s.ofertas.find((x) => x.id === id), e = this.jogo.estado; if (!o) return { ok: false, motivo: 'Essa proposta já não vale.' };
    const atual = this.contrato(o.espaco); if (atual && !(atual.fim === e.temporada && this.perto())) return { ok: false, motivo: 'Este espaço já tem dono.' }; if (atual?.depois) return { ok: false, motivo: `O próximo ano já está acertado com a ${marca(atual.depois.marca).nome}.` }; const fora = new Set(this.fecha(o));
    const comeca = atual ? e.temporada + 1 : e.temporada; if (atual) { atual.depois = { ...this.novo(o, comeca) }; } else { s.contratos = s.contratos.filter((c) => c.espaco !== o.espaco); s.contratos.push(this.novo(o, comeca)); }
    if (o.luvas) { this.jogo.lancar(this.clube, 'Patrocínio', o.luvas); this.jogo.orcamento().verba += Math.round(o.luvas * 0.5); }
    if (o.espaco === 'estadio' && !atual) this.batizar(o.marca); s.ofertas = s.ofertas.filter((x) => x.espaco !== o.espaco && !fora.has(x.marca)); for (const x of s.sondagens ?? []) if (!x.perdida && fora.has(x.marca)) x.perdida = { valor: o.mensal, para: o.marca };
    return { ok: true, motivo: `${marca(o.marca).nome} ${atual ? `entra em ${comeca}` : 'fechou'}: ${dinheiro(o.mensal)} por mês até ${comeca + o.anos - 1}.` };
  }
  private novo(o: OfertaPatrocinio, comeca: number): ContratoPatrocinio { return { espaco: o.espaco, marca: o.marca, tipo: o.tipo, mensal: o.mensal, vitoria: o.vitoria, titulo: o.titulo, desde: comeca, fim: comeca + o.anos - 1, nivel: this.divisao() }; }
  /** Pedir mais: aceita até o teto dela. Passou do teto, perde a paciência; na terceira vez, vai embora. */
  pedirMais(id: string): { ok: boolean; motivo: string } {
    const s = this.st, o = s.ofertas.find((x) => x.id === id); if (!o) return { ok: false, motivo: 'Essa proposta já não vale.' }; const quer = cem(o.mensal * (1 + dados.passo));
    if (quer <= o.teto) { o.mensal = quer; return { ok: true, motivo: `Eles aceitam pagar ${dinheiro(quer)} por mês.` }; }
    o.paciencia--; if (o.paciencia <= 0) { s.ofertas = s.ofertas.filter((x) => x !== o); return { ok: false, motivo: `A ${marca(o.marca).nome} cansou e retirou a proposta.` }; }
    if (o.mensal < o.teto) { o.mensal = o.teto; return { ok: true, motivo: `Chegaram ao limite: ${dinheiro(o.mensal)} por mês.` }; } return { ok: false, motivo: 'Dizem que não dá para pagar mais. Insistir pode custar o acordo.' };
  }
  recusar(id: string) { this.st.ofertas = this.st.ofertas.filter((o) => o.id !== id); }
  /** O nome do estádio muda enquanto o contrato durar. */
  private batizar(id: string | null) { const c = this.clube; if (id) { c.estadio.original ??= c.estadio.nome; c.estadio.nome = `Arena ${marca(id).curto.replace(/^./, (x) => x.toUpperCase())}`; } else if (c.estadio.original) { c.estadio.nome = c.estadio.original; delete c.estadio.original; } }
  /** No primeiro ano com nome novo, parte da torcida torce o nariz. */
  publico(casa: Clube): number { if (casa.id !== this.jogo.estado.gestor.clubeId) return 1; const c = this.contrato('estadio'); return c && c.desde === this.jogo.estado.temporada ? dados.publicoComNome : 1; }
  aposJogo(p: Partida) {
    const id = this.clube?.id; if (!id || !p.placar || (p.mandanteId !== id && p.visitanteId !== id)) return; const [a, b] = p.mandanteId === id ? p.placar : [p.placar[1], p.placar[0]]; if (a <= b) return;
    const v = this.contratos().reduce((s, c) => s + (c.vitoria ?? 0), 0); if (v) this.jogo.lancar(this.clube, 'Patrocínio', v);
  }
  titulo(nome: string) { const v = this.contratos().reduce((s, c) => s + (c.titulo ?? 0), 0); if (!v) return; this.jogo.lancar(this.clube, 'Patrocínio', v); this.jogo.mensagem('diretoria', 'Bônus dos patrocinadores', `O título (${nome}) rendeu ${dinheiro(v)} dos patrocinadores.`, false); }
  /** Virada do ano: entra quem já estava acertado, sai quem terminou e as marcas mundiais rompem com quem caiu. */
  virarTemporada() {
    if (!this.jogo.clubeDoGestor()) return; const s = this.st, t = this.jogo.estado.temporada, estadio = s.contratos.find((c) => c.espaco === 'estadio')?.marca;
    s.contratos = s.contratos.flatMap((c) => (c.fim >= t ? [c] : c.depois ? [{ ...c.depois, nivel: this.divisao() }] : [])).filter((c) => { const rompe = nivelDaMarca(c.marca).id === 'mundial' && this.divisao() > c.nivel; if (rompe) this.jogo.mensagem('diretoria', `${marca(c.marca).nome} rompeu o contrato`, 'O acordo previa isso em caso de rebaixamento. O espaço está à venda de novo.', true); return !rompe; });
    const agora = s.contratos.find((c) => c.espaco === 'estadio')?.marca; if (agora !== estadio) this.batizar(agora ?? null); s.visto = {};
  }

  /** Marcas das placas em volta do campo: as do seu clube primeiro e, nas outras vagas, marcas do tamanho do mandante. */
  placas(clubeId: string, quantas = 8): Marca[] {
    const c = this.jogo.estado.clubes[clubeId], rep = c?.reputacao ?? 40, meus = clubeId === this.jogo.estado.gestor.clubeId && this.jogo.estado.patrocinios ? [...new Set(this.contratos().map((x) => x.marca))].map(marca) : [];
    const cabe = (dados.marcas as unknown as Marca[]).filter((m) => !meus.includes(m) && dados.niveis.some((n) => n.id === m.nivel && rep >= n.reputacao) && !(rep > 70 && m.nivel === 'regional'));
    const resto = cabe.sort((a, b) => hashString(`${clubeId}:${a.id}`) - hashString(`${clubeId}:${b.id}`)); return [...meus, ...resto].slice(0, quantas);
  }
}
