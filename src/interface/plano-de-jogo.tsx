/** Como o time deve jogar em cada momento: uma prancheta que desenha as escolhas e, embaixo, cada escolha com o que dá e o que custa. Serve à tela de tática e à partida. */
import { useState } from 'react';
import type { PlanoDeJogo, Tatica } from '../nucleo/entidades/tipos';
import type { EscolhaTatica } from '../nucleo/tatica/efeitos';
import { NOMES_TATICA } from '../nucleo/tatica/formacoes';
import { ITENS, MOMENTOS, opcaoDoPlano, type ItemDoPlano } from '../nucleo/tatica/plano-de-jogo';
import { TrocaTatica } from './medidor-tatica';

const BASE: Record<EscolhaTatica, { nome: string; neutro: string }> = { estilo: { nome: 'Modo de jogo', neutro: 'equilibrado' }, mentalidade: { nome: 'Postura', neutro: 'equilibrada' }, pressao: { nome: 'Pressão', neutro: 'media' }, linha: { nome: 'Linha de defesa', neutro: 'media' }, ritmo: { nome: 'Ritmo', neutro: 'normal' } };
const ehBase = (k: string): k is EscolhaTatica => k in BASE;

/** Meio campo e campo todo em miniatura, com setas e zonas do que foi pedido. O ataque é para cima. */
export function Prancheta({ t, momento }: { t: Tatica; momento: string }) {
  const p = t.plano ?? {}, linha = { baixa: 116, media: 104, alta: 90 }[t.linha], pressiona = { baixa: 84, media: 58, alta: 26 }[t.pressao], lado = p.lado ?? 'normal', gente = { pouca: 2, muita: 5 }[p.chegada ?? ''] ?? (t.mentalidade === 'ofensiva' ? 4 : t.mentalidade === 'defensiva' ? 2 : 3);
  const seta = (d: string, forte = true) => <path className={forte ? 'pr-seta' : 'pr-seta fraca'} d={d} markerEnd="url(#ponta)" />;
  const ataque = momento === 'comBola' || momento === 'placar';
  return (
    <svg className="prancheta" viewBox="0 0 100 140" role="img" aria-label="Desenho de como o time vai jogar">
      <defs><marker id="ponta" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.4" markerHeight="4.4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#ffc23d" /></marker></defs>
      <rect className="pr-campo" x="1" y="1" width="98" height="138" rx="3" /><path className="pr-linha" d="M1 70H99M26 1V21H74V1M26 139V119H74V139M38 1V8H62V1M38 139V132H62V139" /><circle className="pr-linha" cx="50" cy="70" r="12" />
      {momento === 'semBola' && <><rect className="pr-zona" x="3" y={pressiona} width="94" height={linha - pressiona} rx="4" /><path className="pr-defesa" d={`M12 ${linha}H88`} />{[18, 39, 61, 82].map((x) => <circle key={x} className="pr-peca" cx={x} cy={linha} r="3.6" />)}<text x="50" y={pressiona + 9}>{t.pressao === 'alta' ? 'pressão desde lá em cima' : t.pressao === 'baixa' ? 'espera no próprio campo' : 'pressão no meio'}</text></>}
      {momento === 'virada' && <><circle className="pr-bola" cx="50" cy="46" r="2.6" />{(p.perdeu ?? 'normal') === 'apertar' ? <>{seta('M30 62L45 50')}{seta('M70 62L55 50')}{seta('M50 72V54')}</> : p.perdeu === 'recompor' ? <>{seta('M28 52V92')}{seta('M50 58V98')}{seta('M72 52V92')}</> : <>{seta('M36 60L46 50', false)}{seta('M66 56V82', false)}</>}
        <circle className="pr-bola" cx="50" cy="112" r="2.6" />{p.ganhou === 'acelerar' ? <>{seta('M50 108C52 80 60 60 66 28')}{seta('M24 100V54')}</> : p.ganhou === 'segurar' ? <>{seta('M50 112L30 116')}{seta('M30 120L68 122')}</> : seta('M50 108L58 92', false)}</>}
      {ataque && <>
        {p.saida === 'curta' ? <>{seta('M50 132L28 122')}{seta('M28 120L46 104')}{seta('M48 102L68 92')}</> : p.saida === 'longa' ? seta('M50 132C40 96 44 74 52 46') : seta('M50 130L42 108', false)}
        {lado === 'esquerda' ? seta('M22 96C12 70 12 46 18 18') : lado === 'direita' ? seta('M78 96C88 70 88 46 82 18') : lado === 'meio' ? seta('M50 88V30') : <>{seta('M22 88C15 66 15 48 20 28', false)}{seta('M78 88C85 66 85 48 80 28', false)}{seta('M50 82V42', false)}</>}
        {(t.estilo === 'pontas') && <>{seta('M14 14L38 13')}{seta('M86 14L62 13')}</>}
        {Array.from({ length: gente }, (_, i) => <circle key={i} className="pr-peca" cx={50 + (i - (gente - 1) / 2) * 8.5} cy={i % 2 ? 12 : 17} r="3.2" />)}
      </>}
    </svg>
  );
}

export function PlanoDeJogoPainel({ t, aoAjustar, aoPlano, parado, compacto }: { t: Tatica; aoAjustar: (k: EscolhaTatica, v: string) => void; aoPlano: (p: PlanoDeJogo) => void; parado?: boolean; compacto?: boolean }) {
  const [momento, setMomento] = useState(MOMENTOS[0].id), m = MOMENTOS.find((x) => x.id === momento)!;
  const escolher = (k: ItemDoPlano, v: string) => { const p = { ...t.plano } as Record<string, string>; if (v === 'normal') delete p[k]; else p[k] = v; aoPlano(p); };
  const mexidos = (id: string) => MOMENTOS.find((x) => x.id === id)!.itens.filter((k) => (ehBase(k) ? (t[k] ?? BASE[k].neutro) !== BASE[k].neutro : !!t.plano?.[k as ItemDoPlano] && t.plano[k as ItemDoPlano] !== 'normal')).length;
  return (
    <div className={`pdj${compacto ? ' compacto' : ''}`}>
      <div className="pdj-momentos" role="tablist" aria-label="Momentos do jogo">{MOMENTOS.map((x) => <button key={x.id} role="tab" aria-selected={x.id === momento} onClick={() => setMomento(x.id)}>{x.nome}{mexidos(x.id) > 0 && <b>{mexidos(x.id)}</b>}</button>)}</div>
      <div className="pdj-corpo">
        <Prancheta t={t} momento={momento} />
        <div className="pdj-itens">{m.itens.map((k) => {
          if (ehBase(k)) { const v = t[k] ?? BASE[k].neutro; return <fieldset key={k} disabled={parado}><legend>{BASE[k].nome}</legend><div className="pdj-ops">{Object.entries(NOMES_TATICA[k]).map(([id, n]) => <button key={id} aria-pressed={v === id} onClick={() => aoAjustar(k, id)}>{n.replace(/^Linha /, '').replace(/^./, (c) => c.toUpperCase())}</button>)}</div>{v !== BASE[k].neutro && <TrocaTatica escolha={k} valor={v} />}</fieldset>; }
          const it = ITENS[k as ItemDoPlano], o = opcaoDoPlano(k as ItemDoPlano, t.plano);
          return <fieldset key={k} disabled={parado}><legend title={it.dica}>{it.nome}{it.dica && <small> {it.minuto}' em diante</small>}</legend><div className="pdj-ops">{it.opcoes.map((x) => <button key={x.id} aria-pressed={o.id === x.id} title={x.ganha ? `+ ${x.ganha}. − ${x.paga}.` : undefined} onClick={() => escolher(k as ItemDoPlano, x.id)}>{x.nome}</button>)}</div>{o.ganha && <p className="troca-tatica"><span className="pos">+ {o.ganha}</span><span className="neg">− {o.paga}</span></p>}</fieldset>;
        })}</div>
      </div>
    </div>
  );
}
