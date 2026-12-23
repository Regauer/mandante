import { useRef, useState } from 'react';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Tatica } from '../nucleo/entidades/tipos';
import { disponivel, escalar, valorNaVaga } from '../nucleo/tatica/escalacao';
import { desenhoDaTatica, LISTA_FORMACOES, NOMES_TATICA, posicaoPorLugar, vagasDaTatica, type Vaga } from '../nucleo/tatica/formacoes';
import { colunasJogador, Segmentado, TabelaOrdenavel } from './componentes';
import { FotoJogador } from './foto';
import { CartaoRapido } from './elenco';
import { Especialistas } from './especialistas';
import { capitaoNatural } from '../nucleo/tatica/especialistas';
import { MedidorTatica, TrocaTatica } from './medidor-tatica';
import { faixaNota } from '../nucleo/entidades/categorias';
import { usePuxar } from './puxar';
import type { PropsTela } from './telas';

// conversão entre a grade do motor (x 0–11, y 0–7) e a porcentagem do campo desenhado (gol embaixo)
const paraTela = (v: { x: number; y: number }) => ({ left: ((7 - v.y) / 7) * 84 + 8, top: 94 - (v.x / 11) * 86 });
const daTela = (left: number, top: number) => ({ y: 7 - ((left - 8) / 84) * 7, x: ((94 - top) / 86) * 11 });
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function TaticaTela({ jogo, atualizar, abrirJogador }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const t = clube.tatica;
  const elenco = jogo.elenco(clube.id);
  const esc = escalar(elenco, t);
  const vagas = vagasDaTatica(t);
  const [selecionada, setSelecionada] = useState<number | null>(null);
  const [arrasto, setArrasto] = useState<{ vaga: number; left: number; top: number } | null>(null);
  const [nomeSalvar, setNomeSalvar] = useState('');
  const [cartao, setCartao] = useState<{ x: number; y: number; j: Jogador } | null>(null);
  const campo = useRef<HTMLDivElement>(null);
  const inicio = useRef<{ x: number; y: number; moveu: boolean } | null>(null);
  const titularPorVaga = new Map(esc.titulares.map((x) => [x.vaga, x.jogador]));
  const mudar = (parcial: Partial<Tatica>) => { jogo.definirTatica({ ...t, ...parcial }); atualizar(); };
  const escalacaoAtual = () => t.escalacao ?? vagas.map((_, i) => titularPorVaga.get(i)?.id ?? null);

  const colocar = (vaga: number, j: Jogador) => {
    const atual = escalacaoAtual();
    const de = atual.indexOf(j.id);
    const nova = [...atual];
    if (de >= 0) nova[de] = atual[vaga]; // troca de lugar com quem estava
    nova[vaga] = j.id;
    mudar({ escalacao: nova });
    setSelecionada(null);
  };

  const pontoNoCampo = (e: { clientX: number; clientY: number }) => {
    const r = campo.current!.getBoundingClientRect();
    return { left: limitar(((e.clientX - r.left) / r.width) * 100, 4, 96), top: limitar(((e.clientY - r.top) / r.height) * 100, 4, 97) };
  };

  /** Vaga mais perto do ponteiro, se ele estiver em cima do campo. */
  const vagaSob = (p: { x: number; y: number } | null) => {
    const r = campo.current?.getBoundingClientRect(); if (!p || !r || p.x < r.left - 10 || p.x > r.right + 10 || p.y < r.top - 10 || p.y > r.bottom + 10) return -1;
    const q = pontoNoCampo({ clientX: p.x, clientY: p.y }), l = vagas.map((v, i) => ({ i, d: Math.hypot(paraTela(v).left - q.left, paraTela(v).top - q.top) })).sort((a, b) => a.d - b.d)[0];
    return l && l.d < 14 ? l.i : -1;
  };
  const { puxando, comecar, foiArrasto } = usePuxar<Jogador>((j, p) => { const v = vagaSob(p); if (v >= 0) colocar(v, j); });
  const alvoPuxado = vagaSob(puxando);

  const soltar = (vaga: number, left: number, top: number) => {
    const alvo = vagas.findIndex((v, i) => {
      if (i === vaga) return false;
      const p = paraTela(v);
      return Math.hypot(p.left - left, p.top - top) < 5.5;
    });
    if (alvo >= 0) {
      const j = titularPorVaga.get(vaga);
      if (j && vagas[alvo].pos !== 'GOL') colocar(alvo, j);
      return;
    }
    if (vagas[vaga].pos === 'GOL') return;
    const { x, y } = daTela(left, top);
    const nx = limitar(x, 1.4, 10), ny = limitar(y, 0.2, 6.8);
    const novas: Vaga[] = vagas.map((v, i) => (i === vaga ? { pos: posicaoPorLugar(nx, ny), x: nx, y: ny } : { ...v }));
    mudar({ posicoes: novas, escalacao: escalacaoAtual() });
  };

  const capitaoId = esc.titulares.some((x) => x.jogador.id === t.capitao) ? t.capitao : capitaoNatural(esc.titulares)?.jogador.id;
  const candidatos = selecionada !== null
    ? elenco.filter(disponivel).sort((a, b) => valorNaVaga(b, vagas[selecionada].pos) - valorNaVaga(a, vagas[selecionada].pos))
    : [];
  const salvas = jogo.estado.gestor.taticasSalvas ?? [];
  const personalizada = !!t.posicoes;

  return (
    <>
      <div className="cabecalho">
        <div><h1>Elenco e tática</h1><p className="lead" style={{ margin: 0 }}>Arraste um jogador para mudar a posição dele, ou solte em cima de outro para trocá-los. Clique para escolher quem joga ali. A função muda conforme o lugar: um meia aberto vira ponta, um volante recuado vira zagueiro.</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => mudar({ escalacao: null })} disabled={!t.escalacao}>Escalação automática</button>
          <button className="btn" onClick={() => mudar({ posicoes: null })} disabled={!personalizada}>Voltar ao desenho original</button>
        </div>
      </div>
      <div className="grade tatica-grade">
        <div>
          <div className="desenho-tatico"><strong>{personalizada ? desenhoDaTatica(vagas) : t.formacao}</strong>{personalizada && <span className="mudo"> · desenho próprio, partindo do {t.formacao}</span>}</div>
          <div ref={campo} className={`campo-tatico${arrasto ? ' arrastando' : ''}`} aria-label="Campo com a escalação"
            onPointerMove={(e) => {
              if (!arrasto || !inicio.current) return;
              if (Math.hypot(e.clientX - inicio.current.x, e.clientY - inicio.current.y) > 5) inicio.current.moveu = true;
              setArrasto({ vaga: arrasto.vaga, ...pontoNoCampo(e) });
            }}
            onPointerUp={() => {
              if (!arrasto) return;
              if (inicio.current?.moveu) soltar(arrasto.vaga, arrasto.left, arrasto.top);
              else setSelecionada(arrasto.vaga === selecionada ? null : arrasto.vaga);
              setArrasto(null); inicio.current = null;
            }}
            onPointerLeave={() => { setArrasto(null); inicio.current = null; }}>
            <div className="area cima" /><div className="area baixo" />
            {vagas.map((v, i) => {
              const j = titularPorVaga.get(i);
              const pos = arrasto?.vaga === i ? { left: arrasto.left, top: arrasto.top } : paraTela(v);
              const funcao = arrasto?.vaga === i && v.pos !== 'GOL' ? posicaoPorLugar(limitar(daTela(pos.left, pos.top).x, 1.4, 10), limitar(daTela(pos.left, pos.top).y, 0.2, 6.8)) : v.pos;
              return (
                <button key={i} className={`peca${selecionada === i ? ' selecionada' : ''}${arrasto?.vaga === i ? ' segurando' : ''}${alvoPuxado === i ? ' alvo' : ''}`} style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
                  onPointerDown={(e) => { (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); inicio.current = { x: e.clientX, y: e.clientY, moveu: false }; setArrasto({ vaga: i, ...paraTela(v) }); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelecionada(i === selecionada ? null : i); } }}
                  onMouseEnter={(e) => { if (!j || arrasto) return; const r = e.currentTarget.getBoundingClientRect(); setCartao({ x: r.right + 8, y: r.top, j }); }}
                  onMouseLeave={() => setCartao(null)}
                  aria-label={`${funcao}${j ? ` — ${j.nome}` : ' — vaga vazia'}`}>
                  <div className={`disco${j ? ' com-foto' : ''}`} style={{ background: clube.cores[0], color: clube.cores[0] === '#ffffff' ? '#111' : '#fff', borderColor: clube.cores[1] ?? '#000' }}>
                    {j ? <FotoJogador jogo={jogo} j={j} tamanho={60} /> : funcao}
                    {j && <span className="disco-pos">{funcao}</span>}
                    {j && j.id === capitaoId && <span className="disco-capitao" title="Capitão">C</span>}
                    {j && <span className={`disco-nota ${faixaNota(overall(j, funcao))}`}>{overall(j, funcao)}</span>}
                  </div>
                  <span className="nome">{j ? j.apelido : 'vazio'}</span>
                </button>
              );
            })}
          </div>
          <div className="reservas-arrastar">
            <h3>Banco e reservas <span className="mudo">· arraste para o campo</span></h3>
            <div className="fichas">
              {elenco.filter((j) => !esc.titulares.some((x) => x.jogador.id === j.id)).sort((a, b) => overall(b) - overall(a)).map((j) => {
                const fora = !disponivel(j);
                return (
                  <div key={j.id} onMouseEnter={(e) => { const r = e.currentTarget.getBoundingClientRect(); setCartao({ x: r.right + 8, y: r.top, j }); }} onMouseLeave={() => setCartao(null)} className={`ficha-res${fora ? ' fora' : ''}${puxando?.item.id === j.id ? ' saindo' : ''}`} onPointerDown={(e) => { if (!fora) comecar(j, e); }}
                    onClick={() => { if (foiArrasto()) return; if (selecionada !== null && !fora) colocar(selecionada, j); else abrirJogador(j); }} title={fora ? (j.naSelecao ? 'Com a seleção' : j.lesaoDias > 0 ? 'Lesionado' : 'Suspenso') : 'Arraste para o campo'}>
                    <FotoJogador jogo={jogo} j={j} tamanho={40} />
                    <span className="pos-mini">{j.posicao}</span><span className="nm">{j.apelido}{fora && <small className="neg">{j.naSelecao ? 'Na seleção' : j.lesaoDias > 0 ? `Lesionado, ${j.lesaoDias} dias` : j.suspensoJogos === 1 ? 'Suspenso' : `Suspenso, ${j.suspensoJogos} jogos`}</small>}</span><strong>{overall(j)}</strong>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div>
          {selecionada !== null ? (
            <div className="bloco">
              <h2>Quem joga de {vagas[selecionada].pos}?</h2>
              <p className="mudo" style={{ marginTop: 0 }}>Ordenado pelo rendimento nessa função (atributos, familiaridade e condição física).</p>
              <TabelaOrdenavel linhas={candidatos} chave={(j) => j.id} aoClicar={(j) => colocar(selecionada, j)}
                colunas={[
                  ...colunasJogador(jogo).filter((c) => ['pos', 'nome', 'estilo', 'cond'].includes(c.id)),
                  { id: 'aqui', rotulo: `Geral de ${vagas[selecionada].pos}`, valor: (j) => overall(j, vagas[selecionada].pos), num: true },
                ]} />
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setSelecionada(null)}>Fechar</button>
            </div>
          ) : (
            <div className="bloco">
              <div className="campo" style={{ marginBottom: 14 }}><label>Formação base</label>
                <Segmentado opcoes={LISTA_FORMACOES.map((f) => ({ v: f, rotulo: f }))} valor={t.formacao} aoMudar={(f) => mudar({ formacao: f, escalacao: null, posicoes: null })} />
              </div>
              {(['estilo', 'mentalidade', 'pressao', 'linha', 'ritmo'] as const).map((k) => (
                <div key={k} className="campo" style={{ marginBottom: 14 }}>
                  <label>{{ estilo: 'Modo de jogo', mentalidade: 'Mentalidade', pressao: 'Pressão sem a bola', linha: 'Altura da linha defensiva', ritmo: 'Ritmo' }[k]}</label>
                  <Segmentado opcoes={Object.entries(NOMES_TATICA[k]).map(([v, rotulo]) => ({ v, rotulo }))} valor={t[k] ?? 'equilibrado'} aoMudar={(v) => mudar({ [k]: v } as Partial<Tatica>)} />
                  <TrocaTatica escolha={k} valor={t[k] ?? 'equilibrado'} />
                </div>
              ))}
              <h3>O que essa tática muda</h3>
              <MedidorTatica tatica={t} />
              <p className="mudo" style={{ margin: '8px 0 0' }}>A força do elenco pesa mais. A tática muda o jeito do jogo e desequilibra quando os times são parecidos.</p>
              <h3 style={{ marginTop: 18 }}>Capitão e cobradores</h3>
              <Especialistas titulares={esc.titulares} tatica={t} mudar={mudar} />
              <h3 style={{ marginTop: 18 }}>Minhas táticas</h3>
              <div className="linha-acoes" style={{ marginTop: 0 }}>
                <input type="text" placeholder="Nome, ex.: Contra-ataque" value={nomeSalvar} onChange={(e) => setNomeSalvar(e.target.value)} maxLength={24} aria-label="Nome da tática" />
                <button className="btn" disabled={!nomeSalvar.trim()} onClick={() => {
                  const g = jogo.estado.gestor;
                  g.taticasSalvas = [...salvas.filter((s) => s.nome !== nomeSalvar.trim()), { nome: nomeSalvar.trim(), tatica: { ...t, escalacao: null, capitao: null, cobradores: undefined, posicoes: t.posicoes ? t.posicoes.map((p) => ({ ...p })) : null } }].slice(-6);
                  setNomeSalvar(''); atualizar();
                }}>Salvar tática</button>
              </div>
              {salvas.length > 0 && (
                <div className="taticas-salvas">
                  {salvas.map((s) => (
                    <div key={s.nome} className="tatica-salva">
                      <button className="chip" onClick={() => mudar({ ...s.tatica, escalacao: null, capitao: t.capitao, cobradores: t.cobradores, posicoes: s.tatica.posicoes ? s.tatica.posicoes.map((p) => ({ ...p })) : null })}>{s.nome} <span className="mudo">({s.tatica.posicoes ? desenhoDaTatica(s.tatica.posicoes) : s.tatica.formacao})</span></button>
                      <button className="link" aria-label={`Apagar ${s.nome}`} onClick={() => { jogo.estado.gestor.taticasSalvas = salvas.filter((x) => x !== s); atualizar(); }}>×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {puxando && <div className="ficha-res puxada" style={{ left: puxando.x, top: puxando.y }}><FotoJogador jogo={jogo} j={puxando.item} tamanho={40} /><span className="pos-mini">{puxando.item.posicao}</span><span className="nm">{puxando.item.apelido}</span><strong>{overall(puxando.item)}</strong></div>}
      {cartao && !arrasto && !puxando && <CartaoRapido jogo={jogo} j={cartao.j} x={cartao.x} y={cartao.y} />}
    </>
  );
}

