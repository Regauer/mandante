/** Memória da carreira: o que o gestor viveu e ainda volta. Contagens, quem já foi seu, o álbum e o sonho. */
import sonhosJson from '../../dados/sonhos.json';
import { hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Jogador, Momento, Partida, RegistroTransferencia } from '../nucleo/entidades/tipos';
import { partes } from '../nucleo/tempo/datas';
import { Feitos } from './feitos';
import { dinheiro, type Jogo } from './jogo';

export interface Sonho { id: string; nome: string; texto: string; conta: string; alvo: number; icone: string }
export const SONHOS = sonhosJson.sonhos as Sonho[];
export type Marca = 'vitorias' | 'gols' | 'semSofrer' | 'viradas' | 'fora' | 'zebras' | 'classicos' | 'tarde' | 'hat' | 'seis' | 'penaltis' | 'elite' | 'golsJovens' | 'golsFalta' | 'golsCabeca' | 'supercopas' | 'continentais' | 'mundiais' | 'selecoes' | 'titulos' | 'acessos' | 'temporadas' | 'daBase' | 'golsDeEx' | 'publicoMil' | 'semCartao' | 'sonhos' | 'artilheiros' | 'vendaDaBaseMi' | 'temporadasNoClube' | 'paises' | 'ligasSeguidas' | 'tiposDeTaca' | 'copinhas' | 'fichas';
/** Quantos momentos cada temporada guarda: os mais fortes ficam. */
const POR_ANO = 8, MAX_EX = 160;
const PRINCIPAIS = new Set(['lib', 'ucl', 'afccl', 'cafcl', 'ccc']);

/** Tipos de foto que se repetiriam todo mês. */
const REPETE = new Set<string>(['heroi', 'drama', 'goleada', 'estreia']);
export class Memoria {
  readonly feitos: Feitos;
  constructor(private jogo: Jogo) { this.feitos = new Feitos(jogo); }
  noClube(j: Jogador) { return this.feitos.noClube(j); }
  /** Corrige para cima uma contagem que começou depois da carreira. */
  aoMenos(m: Marca, n: number) { this.marcas[m] = Math.max(this.marcas[m] ?? 0, n); }
  private get e() { return this.jogo.estado; }
  private get g() { return this.jogo.estado.gestor; }
  private get marcas(): Record<string, number> {
    if (this.g.marcas) return this.g.marcas;
    // carreira de antes: o que dá para saber pelo histórico já conta
    const h = this.g.historico; return (this.g.marcas = { vitorias: h.reduce((s, x) => s + x.vitorias, 0), temporadas: new Set(h.map((x) => x.temporada)).size });
  }

  /** Quanto o gestor já tem de cada contagem. Títulos e passagens saem do histórico; o resto é somado a cada jogo. */
  valor(m: string): number {
    const g = this.g, t = g.titulos, liga = (id: string) => this.e.competicoes[id]?.nivel === 1;
    switch (m) {
      case 'titulos': return t.length;
      case 'supercopas': return t.filter((x) => x.competicaoId.startsWith('super-')).length;
      case 'continentais': return t.filter((x) => PRINCIPAIS.has(x.competicaoId)).length;
      case 'mundiais': return t.filter((x) => ['mundial', 'intercontinental'].includes(x.competicaoId)).length;
      case 'selecoes': return t.filter((x) => x.competicaoId.startsWith('sel-')).length;
      case 'paises': return new Set(t.filter((x) => !x.competicaoId.startsWith('sel-') && this.e.clubes[x.clubeId]).map((x) => this.jogo.paisDo(x.clubeId))).size;
      case 'ligasSeguidas': { const anos = [...new Set(t.filter((x) => liga(x.competicaoId)).map((x) => x.temporada))].sort((a, b) => a - b); let melhor = 0, n = 0, ant = -9; for (const a of anos) { n = a === ant + 1 ? n + 1 : 1; ant = a; melhor = Math.max(melhor, n); } return melhor; }
      case 'tiposDeTaca': return [t.some((x) => liga(x.competicaoId)), t.some((x) => x.competicaoId.startsWith('copa-') && !x.competicaoId.endsWith('-liga')), t.some((x) => PRINCIPAIS.has(x.competicaoId)), t.some((x) => x.competicaoId.startsWith('super-'))].filter(Boolean).length;
      case 'temporadasNoClube': { let n = 0; for (const h of [...g.historico].reverse()) { if (h.clubeId === g.clubeId) n++; else break; } return n; }
      case 'artilheiros': return (g.premiados ?? []).filter((p) => /artilheiro/i.test(p.id)).length;
      default: return Math.floor(this.marcas[m] ?? 0);
    }
  }
  soma(m: Marca, n = 1) { this.marcas[m] = (this.marcas[m] ?? 0) + n; }

  // ---------------------------------------------------------------- quem já foi seu
  /** Guarda quem saiu do clube enquanto o gestor mandava. */
  saiu(j: Pick<Jogador, 'id' | 'nome'>, valor: number, como: 'venda' | 'dispensa' | 'fim') {
    const id = this.g.clubeId; if (!id) return; const ex = (this.g.ex ??= {}); ex[j.id] = { dia: this.e.dia, clubeId: id, valor, como };
    const l = Object.entries(ex); if (l.length > MAX_EX) for (const [k] of l.sort((a, b) => a[1].dia - b[1].dia).slice(0, l.length - MAX_EX)) delete ex[k];
  }
  /** Ex-jogadores seus no adversário, do melhor para o pior. */
  exNo(clubeId: string): { j: Jogador; como: string }[] {
    const ex = this.g.ex; if (!ex) return []; const COMO = { venda: 'vendido por você', dispensa: 'dispensado por você', fim: 'saiu no fim do contrato' };
    return this.jogo.elenco(clubeId).filter((j) => ex[j.id]).sort((a, b) => overall(b) - overall(a)).map((j) => ({ j, como: `${COMO[ex[j.id].como]} em ${partes(ex[j.id].dia).ano}` }));
  }
  /** O gestor já treinou este clube? Última temporada em que esteve lá. */
  treinou(clubeId: string): number | null { return clubeId === this.g.clubeId ? null : [...this.g.historico].reverse().find((h) => h.clubeId === clubeId)?.temporada ?? null; }
  /** O reencontro que dá assunto antes do jogo. */
  reencontro(p: Partida): string | null {
    const gid = this.g.clubeId; if (!gid) return null; const adv = p.mandanteId === gid ? p.visitanteId : p.mandanteId, foi = this.treinou(adv), l = this.exNo(adv);
    const dor = this.feitos.ferida(p); if (dor) return `Da última vez eles fizeram ${dor[1]} a ${dor[0]}. É dia de dar o troco.`;
    if (foi) return `Você volta a enfrentar o ${this.jogo.clube(adv).nomeCurto}, que treinou em ${foi}.`;
    return l[0] ? `Reencontro: ${l[0].j.apelido}, ${l[0].como}${l[1] ? `, e ${l[1].j.apelido}` : ''}.` : null;
  }
  aposTransferencia(t: RegistroTransferencia) {
    const gid = this.g.clubeId; if (!gid) return; const j = this.e.jogadores[t.jogadorId];
    if (t.deId === gid && j) {
      this.saiu(j, t.valor, 'venda'); if (j.daBaseDe === gid) this.soma('vendaDaBaseMi', t.valor / 1e6);
      const r = this.g.recordes?.maiorVenda; if (t.valor >= 5e6 && (!r || t.valor >= r.valor)) this.guardar({ tipo: 'venda', titulo: 'Venda recorde', texto: `${t.nome} por ${dinheiro(t.valor)}`, jogadorId: t.jogadorId, clubeId: t.paraId, peso: 5 });
    }
    const c = this.g.recordes?.maiorCompra; if (t.paraId === gid && t.valor >= 5e6 && (!c || t.valor >= c.valor)) this.guardar({ tipo: 'compra', titulo: 'Reforço mais caro', texto: `${t.nome} por ${dinheiro(t.valor)}`, jogadorId: t.jogadorId, clubeId: gid, peso: 5 });
  }

  // ---------------------------------------------------------------- álbum
  guardar(m: Omit<Momento, 'dia' | 'temporada'>) {
    const a = (this.g.album ??= []), ano = this.e.temporada; if (a.some((x) => x.dia === this.e.dia && x.tipo === m.tipo && x.texto === m.texto)) return;
    // uma foto por partida e no máximo duas do mesmo tipo por ano: fica a mais forte
    const igual = m.partidaId ? a.find((x) => x.partidaId === m.partidaId) : undefined, doTipo = REPETE.has(m.tipo) ? a.filter((x) => x.temporada === ano && x.tipo === m.tipo) : [], fraca = igual ?? (doTipo.length >= 2 ? [...doTipo].sort((x, y) => x.peso - y.peso)[0] : undefined);
    if (fraca) { if (fraca.peso >= m.peso) return; a.splice(a.indexOf(fraca), 1); }
    a.push({ ...m, dia: this.e.dia, temporada: ano }); const doAno = a.filter((x) => x.temporada === ano); if (doAno.length > POR_ANO) { const sai = doAno.sort((x, y) => x.peso - y.peso || x.dia - y.dia)[0]; a.splice(a.indexOf(sai), 1); }
  }
  album(): [number, Momento[]][] { const m = new Map<number, Momento[]>(); for (const x of this.g.album ?? []) (m.get(x.temporada) ?? m.set(x.temporada, []).get(x.temporada)!).push(x); return [...m].sort((a, b) => b[0] - a[0]).map(([t, l]) => [t, l.sort((a, b) => a.dia - b.dia)]); }

  // ---------------------------------------------------------------- sonho
  get sonho(): (Sonho & { feito: number; realizado: boolean }) | null { const s = SONHOS.find((x) => x.id === this.g.sonho?.id); if (!s) return null; const v = this.valor(s.conta); return { ...s, feito: Math.min(v, s.alvo), realizado: v >= s.alvo }; }
  /** Três sonhos para escolher: os que faltam, de jeitos diferentes, sempre os mesmos até escolher. */
  opcoesDeSonho(): Sonho[] {
    const feitos = new Set(this.g.sonhosFeitos ?? []), n = feitos.size * 7 + (this.g.sonhoVolta ?? 0), l = SONHOS.filter((s) => !feitos.has(s.id) && s.id !== this.g.sonho?.id && this.valor(s.conta) < s.alvo);
    const ordem = [...l].sort((a, b) => hashString(`${a.id}:${this.e.semente}:${n}`) - hashString(`${b.id}:${this.e.semente}:${n}`)), tres = ordem.slice(0, 3), meu = this.jogo.clubeDoGestor();
    // fora da primeira divisão, um dos três fala de subir
    if (meu && (this.e.competicoes[meu.divisaoId]?.nivel ?? 1) > 1 && !tres.some((s) => s.conta === 'acessos')) { const s = ordem.find((x) => x.conta === 'acessos'); if (s) tres[2] = s; } return tres;
  }
  outrasOpcoes() { this.g.sonhoVolta = (this.g.sonhoVolta ?? 0) + 1; }
  sonhar(id: string) { if (SONHOS.some((s) => s.id === id)) this.g.sonho = { id, desde: this.e.dia }; }

  // ---------------------------------------------------------------- depois de cada jogo
  aposJogo(p: Partida) {
    const gid = this.g.clubeId; if (!gid || !p.placar) return; const l = p.mandanteId === gid ? 0 : 1, eu = this.jogo.clube(gid), adv = this.jogo.clube(l ? p.mandanteId : p.visitanteId), [a, b] = [p.placar[l], p.placar[1 - l]], gols = p.gols ?? [], meus = gols.filter((g) => g.clubeId === gid && g.tipo !== 'contra'), venceu = a > b;
    this.soma('gols', a); if (!b) this.soma('semSofrer'); if (a >= 6) this.soma('seis'); if (l === 0 && p.publico) this.soma('publicoMil', p.publico / 1000);
    if (p.estat && !p.estat[l].amarelos && !p.estat[l].vermelhos) this.soma('semCartao');
    for (const g of meus) { const j = this.e.jogadores[g.jogadorId]; if (j && this.jogo.idade(j) <= 20) this.soma('golsJovens'); if (g.tipo === 'falta') this.soma('golsFalta'); if (g.tipo === 'cabeca') this.soma('golsCabeca'); }
    const conta = new Map<string, number>(); for (const g of meus) conta.set(g.jogadorId, (conta.get(g.jogadorId) ?? 0) + 1); const [heroi, n] = [...conta].sort((x, y) => y[1] - x[1])[0] ?? ['', 0], h = this.e.jogadores[heroi];
    if (n >= 3 && h) { this.soma('hat'); this.guardar({ tipo: 'heroi', titulo: n > 3 ? `${n} gols num jogo só` : 'Três gols e a bola do jogo', texto: `${h.apelido} contra o ${adv.nomeCurto}, ${a} a ${b}`, jogadorId: heroi, clubeId: adv.id, partidaId: p.id, peso: 4 + n }); }
    if (venceu) {
      this.soma('vitorias'); if (l) this.soma('fora'); const zebra = adv.reputacao > eu.reputacao + 6; if (zebra) this.soma('zebras'); const cl = this.jogo.vidaDoClube.classico(p); if (cl) this.soma('classicos');
      let s = 0, atras = false; for (const g of [...gols].sort((x, y) => x.minuto - y.minuto)) { s += g.clubeId === gid ? 1 : -1; if (s < 0) atras = true; } if (atras) this.soma('viradas');
      const ult = [...gols].sort((x, y) => x.minuto - y.minuto).at(-1), noFim = !!ult && ult.minuto >= 88 && ult.clubeId === gid && a - b === 1; if (noFim) this.soma('tarde');
      if (zebra && adv.reputacao > eu.reputacao + 14) this.guardar({ tipo: 'zebra', titulo: 'O dia em que Golias caiu', texto: `${a} a ${b} no ${adv.nomeCurto}`, clubeId: adv.id, partidaId: p.id, peso: 6 });
      else if (a - b >= 5) this.guardar({ tipo: 'goleada', titulo: 'Atropelo', texto: `${a} a ${b} no ${adv.nomeCurto}`, clubeId: adv.id, partidaId: p.id, peso: 2 + a - b });
      else if (noFim) this.guardar({ tipo: 'drama', titulo: `Gol aos ${ult!.minuto}`, texto: `${this.e.jogadores[ult!.jogadorId]?.apelido ?? 'O time'} decide contra o ${adv.nomeCurto}`, jogadorId: ult!.jogadorId, clubeId: adv.id, partidaId: p.id, peso: cl ? 6 : 4 });
      else if (cl && a - b >= 3) this.guardar({ tipo: 'classico', titulo: 'Clássico para guardar', texto: `${a} a ${b} no ${adv.nomeCurto}`, clubeId: adv.id, partidaId: p.id, peso: 6 });
      else if (atras && b >= 2) this.guardar({ tipo: 'virada', titulo: 'Virada', texto: `${a} a ${b} no ${adv.nomeCurto}, depois de sair atrás`, clubeId: adv.id, partidaId: p.id, peso: 4 });
    }
    if (p.penaltis && p.vencedorId === gid) this.soma('penaltis');
    if (p.vencedorId === gid && (this.e.competicoes[adv.divisaoId]?.nivel ?? 9) < (this.e.competicoes[eu.divisaoId]?.nivel ?? 1) && this.jogo.paisDo(adv.id) === this.jogo.paisDo(gid)) this.soma('elite');
    // a lei do ex
    for (const id of new Set(gols.filter((g) => g.clubeId === adv.id && this.g.ex?.[g.jogadorId]).map((g) => g.jogadorId))) {
      const j = this.e.jogadores[id]; if (!j) continue; this.soma('golsDeEx'); this.jogo.mensagem('imprensa', `Lei do ex: ${j.apelido} marcou`, `${j.nome} já foi seu e fez gol contra o ${eu.nomeCurto}. ${venceu ? 'Desta vez não fez falta.' : 'Pediu desculpas à torcida e não comemorou.'}`, false);
    }
    // garoto da base: conta quando completa trinta jogos
    for (const j of this.jogo.elenco(gid)) if (p.notas?.[j.id] !== undefined && j.daBaseDe === gid) { const n = (j.jogosPeloClube = (j.jogosPeloClube ?? 0) + 1); if (n === 30) this.soma('daBase'); if (n === 1) this.guardar({ tipo: 'estreia', titulo: 'Estreia da base', texto: `${j.apelido}, ${this.jogo.idade(j)} anos, contra o ${adv.nomeCurto}`, jogadorId: j.id, clubeId: adv.id, partidaId: p.id, peso: 3 }); }
    this.feitos.aposJogo(p); this.conferir();
  }
  /** Títulos novos viram página do álbum; contagens batidas viram conquista; sonho completo é festa. */
  conferir() {
    const g = this.g, vistos = g.titulosVistos ?? 0; // quem já tinha título ao abrir a carreira vem com a conta feita
    for (const t of g.titulos.slice(vistos)) this.guardar({ tipo: 'titulo', titulo: 'Campeão', texto: this.jogo.copas.nome(t.competicaoId), competicaoId: t.competicaoId, clubeId: t.clubeId, peso: 10 }); g.titulosVistos = g.titulos.length;
    for (const c of this.jogo.conquistas.todas()) if (c.marca && !this.jogo.conquistas.tem(c.id) && this.valor(c.marca) >= (c.alvo ?? 1)) this.jogo.conquistas.desbloquear(c.id);
    const s = this.sonho; if (!s?.realizado) return;
    g.sonhosFeitos = [...(g.sonhosFeitos ?? []), s.id]; delete g.sonho; this.soma('sonhos'); this.jogo.vivencia.ganhar(sonhosJson.xp); g.reputacao = Math.min(100, g.reputacao + sonhosJson.reputacao); this.guardar({ tipo: 'sonho', titulo: 'Sonho realizado', texto: s.nome, clubeId: g.clubeId ?? undefined, peso: 12 });
    this.jogo.mensagem('sistema', `Sonho realizado: ${s.nome}`, `${s.texto}. Sua fama subiu ${sonhosJson.reputacao} pontos. Já dá para escolher o próximo sonho em Você.`, true); this.jogo.conquistas.desbloquear('sonho');
  }
  fimTemporada(subiu: boolean) { this.soma('temporadas'); if (subiu) { this.soma('acessos'); this.guardar({ tipo: 'acesso', titulo: 'Acesso', texto: `O ${this.jogo.clubeDoGestor()?.nomeCurto} subiu de divisão`, clubeId: this.g.clubeId ?? undefined, peso: 9 }); } this.conferir(); }

  /** O que mudou com o jogo de hoje e o que vem a seguir: frases curtas para a janela do resultado. */
  depoisDoJogo(p: Partida): { texto: string; tom: 'pos' | 'neutro' | 'neg'; barra?: number }[] {
    const gid = this.g.clubeId; if (!gid || !p.placar || (p.mandanteId !== gid && p.visitanteId !== gid) || this.e.dia - p.dia > 1) return []; const r: { texto: string; tom: 'pos' | 'neutro' | 'neg'; barra?: number }[] = [], v = this.jogo.vivencia;
    r.push(...this.feitos.dojogo(p));
    if ((this.g.vitoriasSeguidas ?? 0) >= 2) r.push({ texto: `${this.g.vitoriasSeguidas}ª vitória seguida`, tom: 'pos' }); else if ((this.g.invicto ?? 0) >= 4 && !r.some((x) => x.tom === 'neg')) r.push({ texto: `${this.g.invicto} jogos sem perder`, tom: 'pos' });
    for (const d of (this.e.desafios ?? []).filter((d) => !d.feito || (d.feitoEm ?? -9) >= p.dia).map((d) => ({ d, n: d.feito ? d.alvo : v.progresso(d) })).filter((x) => x.n > 0).sort((a, b) => b.n / b.d.alvo - a.n / a.d.alvo).slice(0, 2)) r.push(d.d.feito ? { texto: `${d.d.titulo}: cumprido`, tom: 'pos', barra: 1 } : { texto: `${v.textoDesafio(d.d)}: ${d.n} de ${d.d.alvo}`, tom: 'neutro', barra: d.n / d.d.alvo });
    const s = this.sonho; if (s && ['gols', 'publicoMil', 'zebras', 'daBase', 'vendaDaBaseMi'].includes(s.conta)) r.push({ texto: `${s.nome}: ${s.feito.toLocaleString('pt-BR')} de ${s.alvo.toLocaleString('pt-BR')}`, tom: 'neutro', barra: s.feito / s.alvo });
    const q = this.jogo.proximaPartida(gid); if (q) { const adv: Clube = this.jogo.clube(q.mandanteId === gid ? q.visitanteId : q.mandanteId), d = q.dia - this.e.dia; r.push({ texto: `${this.jogo.vidaDoClube.classico(q) ? 'Vem clássico' : q.fase ? q.fase : 'Agora'}: ${adv.nomeCurto}, ${d <= 1 ? 'amanhã' : `em ${d} dias`}`, tom: 'neutro' }); }
    return [...r.slice(0, 3), ...r.slice(3).slice(-1)];
  }
}
