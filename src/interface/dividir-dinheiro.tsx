/** Para onde vai o dinheiro do clube: contratações, salários, centro de treinamento e base, tudo na mesma conta. */
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { PlanoDeGastos } from '../aplicacao/gestao';
import { CampoDinheiro } from './campo-dinheiro';
import { Ajuda } from './dicas';
import { Icone } from './icones';

export function DividirDinheiro({ jogo, avisar }: { jogo: Jogo; avisar: (m: string) => void }) {
  const G = jogo.gestao, a = G.areas(), parado: PlanoDeGastos = { verba: a.verba, limite: a.limite, ct: 0, base: 0 };
  const [plano, setPlano] = useState<PlanoDeGastos | null>(null), p = plano ?? parado, v = G.prever(p), muda = (x: Partial<PlanoDeGastos>) => setPlano({ ...p, ...x });
  const total = Math.max(1, a.caixa, v.obras + v.verba), pct = (n: number) => `${Math.max(0, (n / total) * 100)}%`, mudou = p.verba !== a.verba || p.limite !== a.limite || p.ct > 0 || p.base > 0;
  /** Quantos níveis o caixa paga, depois do que já foi para a outra obra. */
  const cabem = (nivel: number, outra: number) => { let n = 0; while (nivel + n < 95 && G.custoNiveis(nivel, n + 1) <= a.caixa - outra && n < 30) n++; return n; };
  const vagas = (ct: number) => Math.floor(ct / 15) - Math.floor(a.ct / 15);
  const Obra = ({ campo, titulo, icone, nivel, custo, outra, ajuda, extra }: { campo: 'ct' | 'base'; titulo: string; icone: string; nivel: number; custo: number; outra: number; ajuda: string; extra?: string }) => { const max = cabem(nivel, outra), n = p[campo]; return (
    <div className="dd-area"><Icone nome={icone} tamanho={26} /><div className="dd-nome"><strong>{titulo} <Ajuda>{ajuda}</Ajuda></strong><small>{n ? `Nível ${nivel} → ${nivel + n}${extra ? `. ${extra}` : ''}` : `Nível ${nivel} de 95`}</small></div>
      <div className="dd-niveis" role="group" aria-label={titulo}><button className="btn" disabled={!n} onClick={() => muda({ [campo]: n - 1 })} aria-label="Um nível a menos">−</button><b>{n ? `+${n}` : '0'}</b><button className="btn" disabled={n >= max} onClick={() => muda({ [campo]: n + 1 })} aria-label="Um nível a mais">+</button></div><strong className="dd-valor">{custo ? dinheiro(custo) : <span className="mudo">{nivel >= 95 ? 'no máximo' : `${dinheiro(G.custoNiveis(nivel, 1))} por nível`}</span>}</strong></div>); };
  return (
    <section className="bloco dividir">
      <div className="dd-topo"><h2>Para onde vai o dinheiro <Ajuda>A verba é a parte do caixa que você separa para contratar: o dinheiro só sai quando a compra acontece. CT e base são pagos na hora.</Ajuda></h2><span>Em caixa <strong className={a.caixa < 0 ? 'neg' : ''}>{dinheiro(a.caixa)}</strong></span></div>
      <div className="dd-barra" aria-hidden="true"><i className="verba" style={{ width: pct(Math.min(v.verba, total - v.obras)) }} /><i className="ct" style={{ width: pct(v.custoCt) }} /><i className="base" style={{ width: pct(v.custoBase) }} /></div>
      <p className="dd-legenda"><span className="verba">Contratações {dinheiro(v.verba)}</span>{v.custoCt > 0 && <span className="ct">CT {dinheiro(v.custoCt)}</span>}{v.custoBase > 0 && <span className="base">Base {dinheiro(v.custoBase)}</span>}<span className={v.livre < 0 ? 'neg' : 'livre'}>{v.livre < 0 ? 'Falta' : 'Fica livre'} {dinheiro(Math.abs(v.livre))}</span></p>
      <div className="dd-area larga"><Icone nome="comprar" tamanho={26} /><div className="dd-nome"><strong>Contratações</strong><small>Hoje {dinheiro(a.verba)}</small></div>
        <input type="range" min={0} max={v.verbaMax} step={100000} value={v.verba} onChange={(e) => muda({ verba: Number(e.target.value) })} aria-label="Verba para contratações" /><CampoDinheiro compacto rotulo="Verba para contratações" valor={v.verba} max={v.verbaMax} aoMudar={(x) => muda({ verba: x })} />
        <div className="dd-atalhos">{a.caixa > 0 && <button className="btn mini" onClick={() => muda({ verba: Math.max(0, Math.min(v.verbaMax, a.caixa - v.obras - a.reserva)) })} title={`Deixa ${dinheiro(a.reserva)} no caixa para os salários`}>Tudo, menos a reserva</button>}{a.caixa > 0 && <button className="btn mini" onClick={() => muda({ verba: Math.max(0, Math.min(v.verbaMax, a.caixa - v.obras)) })}>Todo o caixa</button>}</div></div>
      <div className="dd-area larga"><Icone nome="contrato" tamanho={26} /><div className="dd-nome"><strong>Salários por mês</strong><small>Folha de hoje: {dinheiro(a.folha)}</small></div>
        <input type="range" min={a.folhaMin} max={a.folhaMax} step={1000} value={p.limite} onChange={(e) => muda({ limite: Number(e.target.value) })} aria-label="Limite de salários por mês" /><strong className="dd-valor">{dinheiro(p.limite)}</strong></div>
      {Obra({ campo: 'ct', titulo: 'Centro de treinamento', icone: 'treino', nivel: a.ct, custo: v.custoCt, outra: v.custoBase, ajuda: 'Todo o elenco evolui mais rápido, os treinos individuais ficam mais curtos e, a cada 15 níveis, abre mais uma vaga de treino.', extra: vagas(a.ct + p.ct) > 0 ? `+${vagas(a.ct + p.ct)} vaga de treino` : undefined })}
      {Obra({ campo: 'base', titulo: 'Categorias de base', icone: 'base', nivel: a.base, custo: v.custoBase, outra: v.custoCt, ajuda: 'Os garotos que chegam vêm melhores, com mais potencial, e evoluem mais rápido.' })}
      {v.alertas.map((t) => <p key={t} className="dd-alerta">{t}</p>)}
      <div className="linha-acoes"><button className="btn primario" disabled={!mudou || !v.cabe} onClick={() => { const r = G.distribuir({ ...p, verba: v.verba }); setPlano(null); avisar(r.motivo); }}>{v.obras ? `Aplicar e pagar ${dinheiro(v.obras)}` : 'Aplicar'}</button>{mudou && <button className="btn" onClick={() => setPlano(null)}>Desfazer</button>}</div>
    </section>
  );
}
