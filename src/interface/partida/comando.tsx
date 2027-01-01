/** Comando do time durante a partida: campo, reservas, funções e tática. Tudo é rascunho até "Fazer"; a mesma peça serve à lateral e à tela cheia do intervalo. */
import { nomeQueCabe } from '../campo-time';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Jogo } from '../../aplicacao/jogo';
import type { Leitura } from '../../aplicacao/leitura-partida';
import type { Comando, PartidaViva } from '../../aplicacao/partida-viva';
import { faixaNota } from '../../nucleo/entidades/categorias';
import type { FormacaoId, Jogador, Ordem, PlanoDeJogo } from '../../nucleo/entidades/tipos';
import type { Grito } from '../../nucleo/motor-partidas/motor';
import type { EscolhaTatica } from '../../nucleo/tatica/efeitos';
import { desenhoDaTatica, posicaoPorLugar, FORMACOES, LISTA_FORMACOES, NOMES_TATICA, vagasDaTatica, type Vaga } from '../../nucleo/tatica/formacoes';
import { distribuir, TATICAS_PRONTAS } from '../../nucleo/tatica/montagem';
import { temOrdem } from '../../nucleo/tatica/ordens';
import { CampoTime } from '../campo-time';
import { Escudo, Segmentado } from '../componentes';
import { FotoJogador } from '../foto';
import { OrdensJogador } from '../ordens-jogador';
import { PlanoDeJogoPainel } from '../plano-de-jogo';
import { usePuxar } from '../puxar';
import { semBater } from '../sem-bater';
import { parteDoCampo, useMedida } from '../medida';
import { toque } from '../sons';

type Situacao = NonNullable<ReturnType<PartidaViva['mandado']>>;
type Peca = Situacao['emCampo'][number] & { i: number; novo?: boolean };
interface Mudanca { trocas: { sai: string; entra: string }[]; lugares: Record<string, number>; formacao: FormacaoId; posicoes: Vaga[] | null }
const NIVEIS: [string, string][] = [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']];
export const AJUSTES: [EscolhaTatica, string, [string, string][]][] = [['estilo', 'Modo', Object.entries(NOMES_TATICA.estilo)], ['mentalidade', 'Postura', [['defensiva', 'Defensiva'], ['equilibrada', 'Normal'], ['ofensiva', 'Ofensiva']]], ['pressao', 'Pressão', NIVEIS], ['linha', 'Linha', NIVEIS], ['ritmo', 'Ritmo', [['lento', 'Lento'], ['normal', 'Normal'], ['rapido', 'Rápido']]]];
const DESENHOS: { nome: string; formacao: FormacaoId; posicoes: Vaga[] | null }[] = (() => {
  const l = LISTA_FORMACOES.map((f) => ({ nome: f as string, formacao: f, posicoes: null as Vaga[] | null })); for (const p of TATICAS_PRONTAS) { const n = p.desenho; if (p.posicoes && !l.some((x) => x.nome === n)) l.push({ nome: n, formacao: p.formacao, posicoes: p.posicoes as Vaga[] }); } return l;
})();

/** O que foi mexido e ainda não foi mandado. */
export function useRascunho(sit: Situacao | null) {
  const [m, setM] = useState<Mudanca | null>(null);
  const base = useMemo(() => { if (!sit) return null; const v = vagasDaTatica(sit.tatica), lugares: Record<string, number> = {}, usados = new Set<number>(); for (const p of sit.emCampo) { let i = v.indexOf(p.vaga); if (i < 0 || usados.has(i)) i = v.findIndex((x, k) => !usados.has(k) && x.pos === p.vaga.pos); if (i < 0) i = v.findIndex((_, k) => !usados.has(k)); usados.add(i); lugares[p.jogador.id] = i; } return { trocas: [], lugares, formacao: sit.tatica.formacao, posicoes: (sit.tatica.posicoes ?? null) as Vaga[] | null }; }, [sit]);
  // o time pode mudar por baixo (lesão, expulsão, troca automática): o rascunho que não serve mais some
  const vale = m && sit && base && m.trocas.every((t) => sit.emCampo.some((p) => p.jogador.id === t.sai) && sit.banco.some((j) => j.id === t.entra)) && Object.keys(m.lugares).length === sit.emCampo.length ? m : null, r = vale ?? base;
  const vagas = r && sit ? vagasDaTatica({ ...sit.tatica, formacao: r.formacao, posicoes: r.posicoes }) : [];
  const time: Peca[] = !r || !sit ? [] : Object.entries(r.lugares).flatMap(([id, i]) => { const p = sit.emCampo.find((x) => x.jogador.id === id); if (p) return [{ ...p, vaga: vagas[i] ?? p.vaga, i }]; const j = sit.banco.find((x) => x.id === id), t = r.trocas.find((x) => x.entra === id), s = t && sit.emCampo.find((x) => x.jogador.id === t.sai); return j && s ? [{ ...s, jogador: j, vaga: vagas[i], cond: Math.round(j.condicao), nota: 6, amarelos: 0, ordem: undefined, i, novo: true }] : []; });
  const restam = sit && r ? sit.maxSubs - sit.subsFeitas - r.trocas.length : 0, banco = sit && r ? sit.banco.filter((j) => !r.trocas.some((t) => t.entra === j.id)) : [];
  const saindo = sit && r ? r.trocas.map((t) => sit.emCampo.find((p) => p.jogador.id === t.sai)!.jogador) : [];
  const quem = (i: number) => time.find((p) => p.i === i);
  const mudou = !!r && !!base && (r.trocas.length > 0 || r.formacao !== base.formacao || r.posicoes !== base.posicoes || Object.entries(r.lugares).some(([id, i]) => base.lugares[id] !== undefined && base.lugares[id] !== i));
  return {
    time, vagas, banco, saindo, restam, mudou, quantas: r && base ? r.trocas.length + (r.formacao !== base.formacao || r.posicoes !== base.posicoes || Object.entries(r.lugares).some(([id, i]) => base.lugares[id] !== undefined && base.lugares[id] !== i) ? 1 : 0) : 0,
    desenho: r ? (r.posicoes ? desenhoDaTatica(vagas) : r.formacao) : '',
    limpar: () => setM(null),
    /** Dois titulares mudam de lugar, ou um vai para uma vaga vazia. */
    mover(a: string, i: number): boolean { if (!r) return false; const de = r.lugares[a], outro = quem(i); if (de === undefined || de === i || (vagas[i].pos === 'GOL') !== (vagas[de].pos === 'GOL')) return false; const lugares = { ...r.lugares, [a]: i }; if (outro) lugares[outro.jogador.id] = de; setM({ ...r, lugares }); return true; },
    /** Leva um titular para um lugar vazio do campo: a posição dele muda junto. */
    plantar(a: string, q: { x: number; y: number }): boolean { if (!r) return false; const i = r.lugares[a]; if (i === undefined || vagas[i].pos === 'GOL') return false; setM({ ...r, posicoes: vagas.map((v, k) => (k === i ? { pos: posicaoPorLugar(q.x, q.y), ...q } : { ...v })) }); return true; },
    /** Reserva entra no lugar de um titular. */
    entrar(id: string, saiId: string): boolean {
      if (!r || !sit) return false; const j = sit.banco.find((x) => x.id === id), p = time.find((x) => x.jogador.id === saiId); if (!j || !p || ((p.vaga.pos === 'GOL') !== (j.posicao === 'GOL') && p.vaga.pos !== 'GOL')) return false;
      const era = r.trocas.find((t) => t.entra === saiId); if (!era && restam <= 0) return false;
      const lugares = { ...r.lugares }; delete lugares[saiId]; lugares[id] = p.i; setM({ ...r, lugares, trocas: era ? r.trocas.map((t) => (t === era ? { ...t, entra: id } : t)) : [...r.trocas, { sai: saiId, entra: id }] }); return true;
    },
    formar(f: FormacaoId, posicoes: Vaga[] | null) { if (!r || !sit) return; const v = vagasDaTatica({ ...sit.tatica, formacao: f, posicoes }), daVez = (p: { jogador: Jogador }) => sit.banco.find((j) => j.id === r.trocas.find((t) => t.sai === p.jogador.id)?.entra) ?? p.jogador;
      // parte de quem está em campo de verdade: olhar outra formação e voltar devolve o mesmo time
      const volta = base && f === base.formacao && posicoes === base.posicoes; setM({ ...r, formacao: f, posicoes, lugares: volta ? Object.fromEntries(sit.emCampo.map((p) => [daVez(p).id, base.lugares[p.jogador.id]])) : distribuir(sit.emCampo.map((p) => ({ jogador: daVez(p), vaga: p.vaga })), v) }); },
    comandos(): Comando[] { if (!r || !base) return []; const natural: Record<string, number> = { ...base.lugares }; for (const t of r.trocas) { natural[t.entra] = natural[t.sai]; delete natural[t.sai]; } const muda = r.formacao !== base.formacao || r.posicoes !== base.posicoes || Object.entries(r.lugares).some(([id, i]) => natural[id] !== i); return [...r.trocas.map((t) => ({ tipo: 'troca' as const, ...t })), ...(muda ? [{ tipo: 'desenho' as const, formacao: r.formacao, posicoes: r.posicoes, lugares: r.lugares }] : [])]; },
  };
}
export type Rascunho = ReturnType<typeof useRascunho>;

const corDoFolego = (c: number) => (c < 58 ? 'var(--cartao)' : c < 74 ? 'var(--placar)' : 'var(--positivo)');
/** O caminho de volta de `naTela`: do ponto do campo desenhado para a grade da tática. */
const daTela = (left: number, top: number) => ({ x: Math.min(9, Math.max(1.9, 1.9 + 7.1 * Math.max(0, (76.5 - top) / 68.5) ** (1 / 0.95))), y: Math.min(6.8, Math.max(0.2, 7 - ((left - 8) / 84) * 7)) });
const naTela = (v: Vaga) => ({ left: (7 - v.y) / 7 * 84 + 8, top: v.pos === 'GOL' ? 91 : 76.5 - ((Math.min(Math.max(v.x, 1.9), 9) - 1.9) / 7.1) ** 0.95 * 68.5 });
const pct = (q: { left: number; top: number }) => ({ left: `${q.left}%`, top: `${q.top}%` });

export interface PropsComando {
  jogo: Jogo; viva: PartidaViva; sit: Situacao; rasc: Rascunho; cor: string; escolhido: string | null; escolher: (id: string | null) => void; fazer: () => void; ajustar: (k: EscolhaTatica, v: string) => void; planejar: (p: PlanoDeJogo) => void; ordenar: (id: string, o: Ordem | null) => void;
  alvos: { id: string; nome: string }[]; parado: boolean; grande?: boolean; trocas: 'sugerir' | 'auto' | 'nada'; mudarTrocas: (v: 'sugerir' | 'auto' | 'nada') => void;
}

/** Campo com o time e as reservas. Clicar em um e depois no outro, ou arrastar, troca os dois. */
export function QuadroDoTime({ jogo, sit, rasc, cor, escolhido, escolher, parado, grande }: PropsComando) {
  const sel = rasc.time.find((p) => p.jogador.id === escolhido), res = rasc.banco.find((j) => j.id === escolhido);
  const tenta = (ok: boolean) => { toque(ok ? 'aplicar' : 'soltar'); return ok; };
  const campo = useRef<HTMLDivElement>(null), noCampo = (p: { x: number; y: number }) => { const r = campo.current?.getBoundingClientRect(); return r && p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom ? daTela(((p.x - r.left) / r.width) * 100, ((p.y - r.top) / r.height) * 100) : null; };
  const { puxando, comecar, foiArrasto } = usePuxar<{ id: string; reserva: boolean }>((it, p) => { const e = document.elementFromPoint(p.x, p.y)?.closest<HTMLElement>('[data-vaga],[data-banco]'); if (!e) { const q = it.reserva ? null : noCampo(p); if (q) tenta(rasc.plantar(it.id, q)); return; } if (e.dataset.vaga !== undefined) { const i = Number(e.dataset.vaga), o = rasc.time.find((x) => x.i === i); tenta(it.reserva ? !!o && rasc.entrar(it.id, o.jogador.id) : rasc.mover(it.id, i)); } else if (!it.reserva && e.dataset.banco) tenta(rasc.entrar(e.dataset.banco, it.id)); });
  const naVaga = (i: number) => { const p = rasc.time.find((x) => x.i === i); if (res && p) { if (tenta(rasc.entrar(res.id, p.jogador.id))) escolher(null); return; } if (sel && sel.i !== i) { if (tenta(rasc.mover(sel.jogador.id, i))) escolher(null); return; } escolher(p && p.jogador.id !== escolhido ? p.jogador.id : null); };
  const noBanco = (j: Jogador) => { if (sel) { if (tenta(rasc.entrar(j.id, sel.jogador.id))) escolher(null); return; } escolher(escolhido === j.id ? null : j.id); };
  const pos = sel?.vaga.pos, nota = (j: Jogador) => Number(jogo.overallVisto(j, pos ?? j.posicao)), reservas = [...rasc.banco].sort((a, b) => (pos ? Number((b.posicao === 'GOL') === (pos === 'GOL')) - Number((a.posicao === 'GOL') === (pos === 'GOL')) : 0) || nota(b) - nota(a));
  // a foto encolhe com o campo: cinco linhas de gente têm de caber sem o nome de uma entrar na de baixo
  const medida = useMedida(campo), foto = Math.round(Math.max(26, Math.min(grande ? 54 : 42, medida.h ? medida.h / 5.15 - 29 : 99))), ocupa = medida.h ? parteDoCampo(medida, grande ? 92 : 62, foto + 27) : { larg: grande ? 17 : 21, alt: grande ? 15 : 19.5 };
  const postos = semBater(rasc.vagas.map(naTela), ocupa.larg, ocupa.alt, (i) => rasc.vagas[i].pos === 'GOL');
  const titulo = sel && rasc.restam > 0 ? `Quem entra no lugar de ${sel.jogador.apelido}?` : 'Reservas', trocasDe = rasc.restam <= 0 ? 'sem trocas' : `${rasc.restam} ${rasc.restam === 1 ? 'troca' : 'trocas'}`;
  const porLinha = Math.max(1, reservas.length + rasc.saindo.length > 6 ? Math.ceil((reservas.length + rasc.saindo.length) / 2) : 6);
  const lista = <>{reservas.map((j) => <button key={j.id} data-banco={j.id} disabled={parado || (rasc.restam <= 0 && !rasc.saindo.length)} className={`cm-res${escolhido === j.id ? ' escolhido' : ''}${puxando?.item.id === j.id ? ' saindo' : ''}`} onPointerDown={(e) => comecar({ id: j.id, reserva: true }, e)} onClick={() => { if (!foiArrasto()) noBanco(j); }} title={`${j.apelido}, ${j.posicao}, fôlego ${Math.round(j.condicao)}%`}><FotoJogador jogo={jogo} j={j} tamanho={grande ? 50 : 40} /><b className={`nota ${faixaNota(nota(j))}`}>{jogo.overallVisto(j, pos ?? j.posicao)}</b><span>{nomeQueCabe(j.apelido)}</span><small>{j.posicao}</small></button>)}{rasc.saindo.map((j) => <span key={j.id} className="cm-res saiu"><FotoJogador jogo={jogo} j={j} tamanho={grande ? 50 : 40} /><span>{j.apelido}</span><small>sai</small></span>)}</>;
  return (
    <div className={`cm-quadro${grande ? ' grande' : ''}`}>
      <div ref={campo} className={`cm-campo${puxando ? ' arrastando' : ''}`} aria-label="Seu time em campo">
        {(() => { const q = puxando && !puxando.item.reserva && !document.elementFromPoint(puxando.x, puxando.y)?.closest('[data-vaga],[data-banco]') ? noCampo(puxando) : null; const g = puxando && rasc.time.find((x) => x.jogador.id === puxando.item.id)?.vaga.pos === 'GOL'; return q && !g ? <span className="mt-fantasma" style={pct(naTela({ pos: 'MC', ...q }))}>{posicaoPorLugar(q.x, q.y)}</span> : null; })()}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M2 50H98M26 2V17H74V2M26 98V83H74V98" /><rect x="2" y="2" width="96" height="96" rx="2" /><ellipse cx="50" cy="50" rx="11" ry="10" /></svg>
        {rasc.vagas.map((v, i) => { const onde = postos[i], p = rasc.time.find((x) => x.i === i), troca = res ?? (sel && p && sel !== p ? sel.jogador : null), n = p && (troca ? jogo.overallVisto(troca, v.pos) : null);
          return <button key={i} data-vaga={i} disabled={parado} style={{ ...pct(onde), zIndex: Math.round(onde.top / 8) }} className={`cm-peca${p && p.jogador.id === escolhido ? ' escolhido' : ''}${p?.novo ? ' novo' : ''}${!p ? ' vazia' : ''}${puxando?.item.id === p?.jogador.id && p ? ' saindo' : ''}`} onPointerDown={(e) => { if (p) comecar({ id: p.jogador.id, reserva: false }, e); }} onClick={() => { if (!foiArrasto()) naVaga(i); }} title={p ? `${p.jogador.apelido}, ${v.pos}. Fôlego ${p.cond}%, nota ${p.nota.toFixed(1).replace('.', ',')}` : `${v.pos}: vaga vazia`}>
            {p ? <><span className="cm-aro" style={{ width: foto + 4, height: foto + 4, background: `conic-gradient(${corDoFolego(p.cond)} ${p.cond}%, #0b1526 0)` }}><FotoJogador jogo={jogo} j={p.jogador} tamanho={foto} />{n !== null ? <b className={`nota ${faixaNota(Number(n) || 0)}`}>{n}</b> : <b className="cm-nota num">{p.novo || (p as { espera?: boolean }).espera ? 'novo' : p.nota.toFixed(1).replace('.', ',')}</b>}{p.amarelos ? <i className="cm-cartao" title="Tem cartão amarelo" /> : null}{temOrdem(p.ordem) && <i className="cm-ordem" title="Tem função sua" />}{p.lesionado && <i className="cm-lesao" title="Machucado">+</i>}</span><span className="cm-nome">{nomeQueCabe(p.jogador.apelido)}</span></> : <><span className="cm-aro">{v.pos}</span><span className="cm-nome">vazia</span></>}
          </button>; })}
      </div>
      {grande ? <aside className="cm-banco"><header><h3>{titulo}</h3><b>{trocasDe}</b></header><div data-rola>{reservas.map((j) => <button key={j.id} data-banco={j.id} disabled={parado || (rasc.restam <= 0 && !rasc.saindo.length)} className={`${escolhido === j.id ? 'escolhido' : ''}${puxando?.item.id === j.id ? ' saindo' : ''}`} onPointerDown={(e) => comecar({ id: j.id, reserva: true }, e)} onClick={() => { if (!foiArrasto()) noBanco(j); }}><FotoJogador jogo={jogo} j={j} tamanho={44} /><span><strong>{j.apelido}</strong><small>{pos && pos !== j.posicao ? `${j.posicao}, aqui de ${pos}` : j.posicao}</small></span><b className={`nota ${faixaNota(nota(j))}`}>{jogo.overallVisto(j, pos ?? j.posicao)}</b><i className="cm-folego" title={`Fôlego ${Math.round(j.condicao)}%`}><i style={{ width: `${j.condicao}%`, background: corDoFolego(j.condicao) }} /></i></button>)}{rasc.saindo.map((j) => <div key={j.id} className="saiu"><FotoJogador jogo={jogo} j={j} tamanho={44} /><span><strong>{j.apelido}</strong><small>vai sair</small></span></div>)}</div></aside> : <div className="cm-reservas" style={{ ['--por' as string]: porLinha }}><h3>{titulo} <small>{trocasDe}</small></h3><div>{lista}</div></div>}
      {puxando && (() => { const j = sit.banco.find((x) => x.id === puxando.item.id) ?? sit.emCampo.find((x) => x.jogador.id === puxando.item.id)?.jogador; return j ? <span className="cm-puxado" style={{ left: puxando.x, top: puxando.y }}><FotoJogador jogo={jogo} j={j} tamanho={46} /></span> : null; })()}
    </div>
  );
}

/** Formação, tática em uma linha e o botão que manda tudo. */
export function BarraTatica({ sit, rasc, ajustar, fazer, trocas, mudarTrocas, parado }: PropsComando) {
  const atual = DESENHOS.find((d) => d.nome === rasc.desenho);
  return (
    <div className="cm-tatica">
      <label>Formação<select disabled={parado} value={atual?.nome ?? ''} onChange={(e) => { const d = DESENHOS.find((x) => x.nome === e.target.value); if (d) { rasc.formar(d.formacao, d.posicoes ?? (vagasDaTatica(sit.tatica) === sit.tatica.posicoes ? FORMACOES[d.formacao] : null)); toque('aplicar'); } }}>{!atual && <option value="">{rasc.desenho}</option>}{DESENHOS.map((d) => <option key={d.nome} value={d.nome}>{d.nome}</option>)}</select></label>
      {AJUSTES.map(([k, r, l]) => <label key={k}>{r}<select disabled={parado} value={sit.tatica[k] ?? 'equilibrado'} onChange={(e) => ajustar(k, e.target.value)}>{l.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>)}
      <label title="Quem está sem fôlego aos 60, 70 e 80 minutos">Trocas<select value={trocas} onChange={(e) => mudarTrocas(e.target.value as 'auto')}><option value="nada">Eu decido</option><option value="sugerir">Me avise</option><option value="auto">Automáticas</option></select></label>
      {rasc.mudou && <div className="cm-fazer"><span>{rasc.quantas} {rasc.quantas === 1 ? 'mudança' : 'mudanças'}</span><button className="btn" onClick={rasc.limpar}>Desfazer</button><button className="btn primario" onClick={fazer}>Fazer</button></div>}
    </div>
  );
}

/** Funções de quem está escolhido. */
export function FuncaoDoJogador({ jogo, rasc, escolhido, escolher, ordenar, alvos, parado }: PropsComando) {
  const p = rasc.time.find((x) => x.jogador.id === escolhido); if (!p || p.novo || parado) return null; const [g, q] = p.duelos;
  return (
    <section className="cm-funcao"><header><FotoJogador jogo={jogo} j={p.jogador} tamanho={48} /><div><strong>{p.jogador.apelido}</strong><span>{p.vaga.pos}, fôlego {p.cond}%, duelos {g} de {g + q}</span></div><button className="pj-fechar" onClick={() => escolher(null)} aria-label="Fechar">✕</button></header>
      {p.coladoPor && <p className="jv-dica">{p.coladoPor.apelido} está colado nele.</p>}
      <OrdensJogador j={p.jogador} pos={p.vaga.pos} ordem={p.ordem} alvos={alvos} aoMudar={(o) => ordenar(p.jogador.id, o)} />
      {temOrdem(p.ordem) && <button className="btn" onClick={() => ordenar(p.jogador.id, null)}>Tirar as funções</button>}
    </section>
  );
}

/** As falas: cada uma diz o que dá e o que cobra. */
export function Falas({ viva, aoFalar }: { viva: PartidaViva; aoFalar: (t: Grito) => void }) {
  const espera = viva.esperaDoGrito(); if (espera > 0) return <p className="mudo cm-espera">O time acabou de ouvir você. Daqui a {espera} {espera === 1 ? 'minuto' : 'minutos'} dá para falar de novo.</p>;
  return <div className="cm-falas">{viva.gritosAgora().map((g) => <button key={g.tom} className={g.combina ? 'combina' : ''} title={g.motivo} onClick={() => aoFalar(g.tom)}><strong>{g.nome}{g.combina && <em>Boa hora</em>}</strong><span className="pos">+ {g.mais}</span><span className={g.menos === 'Nada' ? 'mudo' : 'neg'}>− {g.menos}</span></button>)}</div>;
}

/** Uma observação do auxiliar, com o que ele faria. */
export function Conselho({ l, aplicar, dispensar, abrir, dica }: { l: Leitura; aplicar: (l: Leitura) => void; dispensar?: () => void; abrir?: () => void; dica: boolean }) {
  return <div className={`cm-conselho ${l.tom}`}><div role={abrir ? 'button' : undefined} onClick={abrir}><strong>{l.texto}</strong>{dica && <span>{l.dica}</span>}</div>{l.acao && <button className="btn primario" onClick={() => aplicar(l)}>{l.fazer}</button>}{dispensar && <button className="btn" onClick={dispensar}>Agora não</button>}</div>;
}

type AbaPausa = 'tatica' | 'plano' | 'funcoes' | 'rival';
/** Pausa e intervalo numa mesa só: banco com nomes, campo, decisões à direita e a conversa com o time embaixo. */
export function Gerencia(p: PropsComando & { titulo: string; placar: string; indice: number; rival: Situacao; ladoRival: 0 | 1; leituras: Leitura[]; aplicar: (l: Leitura) => void; aoFalar: (t: Grito) => void; voltar: () => void; rotuloVoltar: string; vestiario: boolean; numeros: [string, string, string][] }) {
  const { jogo, viva, rival, ladoRival, indice, rasc } = p, clube = viva.clube(ladoRival), saiu = viva.eventos.slice(0, indice).filter((e) => e.tipo === 'substituicao' && e.lado === ladoRival), mudou = viva.reacoes.filter((r) => r.n <= indice && r.lado === ladoRival), t = rival.tatica, [olhando, setOlhando] = useState<string | null>(null), [aba, setAba] = useState<AbaPausa>('tatica'), alvo = rival.emCampo.find((x) => x.jogador.id === olhando);
  const marcador = alvo && rasc.time.filter((x) => ['VOL', 'MC', 'ZAG', 'LD', 'LE'].includes(x.vaga.pos) && !x.novo).sort((a, b) => b.jogador.atr.marcacao + b.cond / 4 - a.jogador.atr.marcacao - a.cond / 4)[0], jaCola = alvo && rasc.time.find((x) => x.ordem?.defesa === 'marcar' && x.ordem.marca === alvo.jogador.id);
  const focado = rasc.time.find((x) => x.jogador.id === p.escolhido && !x.novo); useEffect(() => { if (focado) setAba('funcoes'); }, [focado?.jogador.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const abas: [AbaPausa, string, number][] = [['tatica', 'Tática', 0], ['plano', 'Jogadas', 0], ['funcoes', 'Funções', rasc.time.filter((x) => temOrdem(x.ordem)).length], ['rival', 'Adversário', 0]], espera = viva.esperaDoGrito();
  return (
    <div className="cm-tela" role="dialog" aria-label={p.titulo}>
      <header><h2>{p.titulo}</h2><div className="cm-placar"><Escudo clube={viva.mandante} tamanho={40} /><strong>{viva.mandante.nomeCurto}</strong><b className="num">{p.placar}</b><strong>{viva.visitante.nomeCurto}</strong><Escudo clube={viva.visitante} tamanho={40} /></div><dl>{p.numeros.map(([n, a, b]) => <div key={n}><dt>{n}</dt><dd className="num">{a} <i>x</i> {b}</dd></div>)}</dl><button className="btn primario grande-btn" onClick={p.voltar}>{p.rotuloVoltar}</button></header>
      <section className="cm-meu">
        <div className="cm-topo"><strong>{rasc.desenho}</strong>{rasc.mudou ? <><span>{rasc.quantas} {rasc.quantas === 1 ? 'mudança' : 'mudanças'} por fazer</span><button className="btn" onClick={rasc.limpar}>Desfazer</button><button className="btn primario" onClick={p.fazer}>Fazer</button></> : <span className="mudo">Arraste: reserva para o campo, um pelo outro, ou para um lugar vazio</span>}</div>
        <QuadroDoTime {...p} grande />
      </section>
      <section className="cm-abas-lado">
        <div className="mt-abas" role="tablist">{abas.map(([id, r, n]) => <button key={id} role="tab" aria-selected={aba === id} onClick={() => setAba(id)}>{r}{n > 0 && <b>{n}</b>}</button>)}</div>
        {aba === 'tatica' && <>
          {p.leituras.length > 0 && <div className="cm-dicas">{p.leituras.slice(0, 2).map((l) => <Conselho key={l.id} l={l} dica aplicar={p.aplicar} />)}</div>}
          <div className="cm-linha alta" role="group" aria-label="Formação"><div className="cm-nomes">{DESENHOS.map((d) => <button key={d.nome} disabled={p.parado} aria-pressed={d.nome === rasc.desenho} onClick={() => { rasc.formar(d.formacao, d.posicoes ?? (vagasDaTatica(p.sit.tatica) === p.sit.tatica.posicoes ? FORMACOES[d.formacao] : null)); toque('aplicar'); }}>{d.nome}</button>)}</div></div>
          {AJUSTES.map(([k, r, l]) => <div key={k} className={`cm-linha${l.length > 4 ? ' alta' : ''}`}>{l.length <= 4 && <h3>{r}</h3>}<Segmentado opcoes={l.map(([v, n]) => ({ v, rotulo: n }))} valor={p.sit.tatica[k] ?? 'equilibrado'} aoMudar={(v) => { if (!p.parado) p.ajustar(k, v); }} /></div>)}
          <div className="cm-linha"><h3 title="Quem está sem fôlego aos 60, 70 e 80 minutos">Cansados</h3><Segmentado opcoes={[{ v: 'nada', rotulo: 'Eu decido' }, { v: 'sugerir', rotulo: 'Me avise' }, { v: 'auto', rotulo: 'Troca sozinho' }]} valor={p.trocas} aoMudar={(v) => p.mudarTrocas(v)} /></div></>}
        {aba === 'plano' && <PlanoDeJogoPainel t={p.sit.tatica} aoAjustar={p.ajustar} aoPlano={p.planejar} parado={p.parado} compacto />}
        {aba === 'funcoes' && (focado ? <FuncaoDoJogador {...p} /> : <div className="cm-quem">{[...rasc.time].sort((a, b) => a.vaga.x - b.vaga.x).map((x) => <button key={x.jogador.id} disabled={x.novo} title={x.novo ? 'Escolha as funções depois de fazer a troca' : undefined} onClick={() => p.escolher(x.jogador.id)}><FotoJogador jogo={jogo} j={x.jogador} tamanho={40} /><span><strong>{x.jogador.apelido}</strong><small>{x.vaga.pos}, fôlego {x.cond}%</small></span>{temOrdem(x.ordem) ? <em>Tem função</em> : <b className="num">{x.novo ? 'novo' : x.nota.toFixed(1).replace('.', ',')}</b>}</button>)}</div>)}
        {aba === 'rival' && <div className="cm-rival">
          <h3><Escudo clube={clube} tamanho={28} /> {clube.nomeCurto} no {t.posicoes ? desenhoDaTatica(vagasDaTatica(t)) : t.formacao}</h3>
          <CampoTime jogo={jogo} cor={clube.cores[0]} rotulo={`Time do ${clube.nomeCurto}`} escolhido={olhando} aoClicar={(j) => setOlhando(olhando === j.id ? null : j.id)} time={rival.emCampo.map((x) => ({ jogador: x.jogador, vaga: x.vaga, valor: x.nota.toFixed(1).replace('.', ','), marca: x.amarelos ? <i className="cm-cartao" title="Tem cartão amarelo" /> : undefined }))} />
          {alvo ? <div className="cm-alvo"><strong>{alvo.jogador.apelido}</strong><span>Duelos {alvo.duelos[0]} de {alvo.duelos[0] + alvo.duelos[1]}, {alvo.toques} toques, fôlego {alvo.cond}%</span>{alvo.vaga.pos !== 'GOL' && !p.parado && (jaCola ? <button className="btn" onClick={() => p.ordenar(jaCola.jogador.id, { defesa: 'normal' })}>{jaCola.jogador.apelido} está colado nele. Soltar</button> : marcador && <button className="btn" onClick={() => p.ordenar(marcador.jogador.id, { defesa: 'marcar', marca: alvo.jogador.id })}>Mandar {marcador.jogador.apelido} colar nele</button>)}</div>
            : <p className="mudo">{NOMES_TATICA.estilo[t.estilo ?? 'equilibrado']}, postura {NOMES_TATICA.mentalidade[t.mentalidade].toLowerCase()}, pressão {NOMES_TATICA.pressao[t.pressao].toLowerCase()}, {NOMES_TATICA.linha[t.linha].toLowerCase()}. Clique em um deles para mandar alguém marcar.</p>}
          {(saiu.length > 0 || mudou.length > 0) && <ul>{saiu.map((e, i) => <li key={i}><b className="num">{e.min}'</b> Entrou {viva.jogador(e.jogadorId)?.apelido}, saiu {viva.jogador(e.outroId)?.apelido}</li>)}{mudou.map((r, i) => <li key={`m${i}`}>O técnico deles {r.texto}</li>)}</ul>}
        </div>}
      </section>
      <footer className="cm-fala"><h3>{p.vestiario ? 'O que dizer no vestiário' : 'Falar com o time'}</h3>{espera > 0 ? <p className="mudo">O time acabou de ouvir você. Dá para falar de novo daqui a {espera} {espera === 1 ? 'minuto' : 'minutos'}.</p> : <div>{viva.gritosAgora().map((g) => <button key={g.tom} className={g.combina ? 'combina' : ''} title={g.motivo} onClick={() => p.aoFalar(g.tom)}><strong>{g.nome}{g.combina && <em>Boa hora</em>}</strong><span className="pos">{g.mais}</span>{g.menos !== 'Nada' && <span className="neg">{g.menos}</span>}</button>)}</div>}</footer>
    </div>
  );
}
