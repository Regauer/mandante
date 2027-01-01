/** Categorias de base: a lista dos garotos de um lado e, do outro, o que já se descobriu de quem foi escolhido, o treino dele e os jogos do sub-20. */
import { confirmar, perguntaDeSubir } from './confirmar';
import { useEffect, useRef, useState } from 'react';
import { BASE, conselhoDaBase } from '../aplicacao/base';
import { dinheiro } from '../aplicacao/jogo';
import { faixaNota, notasCategorias } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type AtributoJogo, type Jogador } from '../nucleo/entidades/tipos';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Bandeira } from './bandeira';
import { CacarTalentos, Copinha, Crias } from './base-novidades';
import { Escudo, Segmentado } from './componentes';
import { Ajuda } from './dicas';
import { FotoJogador } from './foto';
import { Icone } from './icones';
import { SeletorPlano } from './plano';
import type { PropsTela } from './telas';
import { TreinoJogador } from './treino';

const dec = (n: number) => n.toFixed(2).replace('.', ',');
function Garotos({ jogo, atualizar }: PropsTela) {
  const V = jogo.vidaDaBase, [ordem, setOrdem] = useState<'potencial' | 'geral' | 'idade' | 'nota'>('potencial'), [aberto, setAberto] = useState<string | null>(null), [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null), [dispensar, setDispensar] = useState<Jogador | null>(null);
  const media20 = (j: Jogador) => (j.sub20?.jogos ? j.sub20.notaSoma / j.sub20.jogos : 0), chave = { potencial: (j: Jogador) => j.potEstimado[1], geral: (j: Jogador) => overall(j), idade: (j: Jogador) => -jogo.idade(j), nota: media20 }[ordem], base = [...jogo.base()].sort((a, b) => chave(b) - chave(a));
  // abrir a tela já conta como visto: quem fica treinando não vira pendência
  const novos = useRef(new Set(jogo.novosNaBase().map((j) => j.id))).current;
  useEffect(() => { if (jogo.novosNaBase().length) { for (const j of jogo.novosNaBase()) novos.add(j.id); jogo.verBase(); atualizar(); } }, [jogo, jogo.estado.dia]); // eslint-disable-line react-hooks/exhaustive-deps
  const agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); atualizar(); }, j = base.find((x) => x.id === aberto) ?? base[0], jogos = jogo.estado.jogosBase ?? [], recente = (x: Jogador) => x.descobriu && jogo.estado.dia - x.descobriu.dia <= 10;
  return (
    <div className="el ba">
      <section className="el-lista" aria-label="Garotos da base">
        <header>
          <div className="el-linha"><label>Ordenar <select value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)}><option value="potencial">Por potencial</option><option value="geral">Por geral</option><option value="idade">Mais novos primeiro</option><option value="nota">Por nota no sub-20</option></select></label></div>
        </header>
        
        <div className="ba-cartas">{base.map((x) => { const o = Math.round(overall(x)), sabe = V.sabe(x), c = conselhoDaBase(jogo, x); return (
          <button key={x.id} className={`ba-carta${x.id === j?.id ? ' ativa' : ''}`} onClick={() => { setAberto(x.id); setAviso(null); }} aria-current={x.id === j?.id ? 'true' : undefined} title={`${x.nome}: ${c.titulo}`}>
            <b className={`nota ${faixaNota(o)}`}>{o}</b><Bandeira pais={x.nacionalidade} tamanho={26} /><FotoJogador jogo={jogo} j={x} tamanho={74} />
            <strong>{x.apelido}</strong><small>{x.posicao}, {jogo.idade(x)} anos</small><span className="ba-teto">até {x.potEstimado[1]}</span><span className="ba-sabe" title={`A comissão conhece ${sabe}% dele`}><i style={{ width: `${sabe}%` }} /></span>
            {(novos.has(x.id) || recente(x) || x.dePerto || c.id === 'suba' || c.id === 'empreste') && <em className={c.id === 'suba' ? 'suba' : ''}>{novos.has(x.id) ? 'Novo' : c.id === 'suba' || c.id === 'empreste' ? c.titulo : recente(x) ? 'Descoberta' : 'De perto'}</em>}</button>); })}{Array.from({ length: Math.min(BASE.maximo - base.length, (3 - (base.length % 3)) % 3 || (base.length < 6 ? 3 : 0)) }, (_, i) => <button key={`v${i}`} className="ba-carta vaga" onClick={() => window.dispatchEvent(new CustomEvent('base-aba', { detail: 'cacar' }))}><Icone nome="busca" tamanho={30} /><strong>Vaga livre</strong><small>Caçar talentos</small></button>)}</div>
        {jogos.length > 0 && <div><h3>Jogos do sub-20</h3><ul className="ba-jogos">{jogos.map((p) => { const a = jogo.estado.clubes[p.advId], m = jogo.base().find((x) => x.id === p.melhorId) ?? jogo.estado.jogadores[p.melhorId]; return <li key={p.dia}><time>{formatarDataCurta(p.dia)}</time><b className={p.placar[0] > p.placar[1] ? 'pos' : p.placar[0] < p.placar[1] ? 'neg' : ''}>{p.placar[0]} x {p.placar[1]}</b>{a && <span><Escudo clube={a} tamanho={22} /> {a.nomeCurto}</span>}<small className="mudo">{m ? `${m.apelido}, nota ${String(p.nota).replace('.', ',')}` : ''}</small></li>; })}</ul></div>}
      </section>

      {j && (() => {
        const o = Math.round(overall(j)), sabe = V.sabe(j), c = conselhoDaBase(jogo, j), subiu = o - (j.ovrTemporada ?? o), lista = V.descobertas(j), cats = notasCategorias(j.posicao, (a: AtributoJogo) => j.atr[a]), sabeNotas = lista.find((x) => x.id === 'notas')!.sabe, falta = lista.find((x) => !x.sabe), mentor = V.mentorDe(j), n = j.sub20;
        return (
          <section className="ba-ficha" key={j.id} aria-label={j.nome}>
            <header><FotoJogador jogo={jogo} j={j} tamanho={120} /><div><h2>{j.nome}</h2><p className="mudo">{NOME_POSICAO[j.posicao]}, {jogo.idade(j)} anos, <Bandeira pais={j.nacionalidade} tamanho={22} /> {j.nacionalidade}{sabeNotas ? `, ${j.altura} cm, ${j.pe === 'D' ? 'destro' : j.pe === 'E' ? 'canhoto' : 'ambidestro'}` : ''}</p>
              <p className={`base-conselho ${c.id}`} title={c.texto}><strong>{c.titulo}</strong><span>{c.texto}</span></p></div>
              <div className="ba-notas"><span><small>Geral</small><b className={`nota ${faixaNota(o)}`}>{o}</b>{subiu > 0 && <i className="pos">+{subiu}</i>}</span><span><small>Pode chegar</small><b className="num">{j.potEstimado[0]}–{j.potEstimado[1]}</b></span></div></header>
            {aviso && <p className={`retorno ${aviso.ok ? 'pos' : 'neg'}`} role="status">{aviso.motivo}</p>}

            <div className="ba-bloco"><div className="ba-topo"><h3>O que já se sabe dele</h3><span className="ba-medidor" title={`${sabe} de 100`}><i style={{ width: `${sabe}%` }} /></span><button className={`btn${j.dePerto ? ' ativo' : ''}`} aria-pressed={!!j.dePerto} title={`Até ${BASE.descoberta.vagas} garotos por vez`} onClick={() => agir(V.observar(j.id))}>{j.dePerto ? 'Acompanhado de perto' : 'Acompanhar de perto'}</button></div>
              <ol className="ba-descobertas">{lista.map((x) => <li key={x.id} className={`${x.sabe ? 'sabe' : x === falta ? 'proxima' : ''}${recente(j) && j.descobriu!.id === x.id ? ' nova' : ''}`}><strong>{x.nome}</strong>{x.sabe ? x.id === 'notas' ? <span className="cr-cats">{cats.map(({ categoria, nota }) => <span key={categoria.id}><small>{categoria.sigla}</small><b className={`nota ${faixaNota(nota)}`}>{nota}</b></span>)}</span> : <span>{x.texto}</span> : <span className="mudo">{x === falta ? 'É a próxima descoberta.' : 'Ainda não se sabe.'}</span>}</li>)}</ol></div>

            <div className="ba-dupla">
              <div className="ba-bloco"><h3>Treino</h3><SeletorPlano jogo={jogo} j={j} aoMudar={atualizar} />
                <label className="ba-mentor" title="O garoto fica mais profissional a cada mês. Cada veterano cuida de um.">Veterano de exemplo <select value={mentor?.id ?? ''} onChange={(e) => agir(V.darMentor(j.id, e.target.value || null))}><option value="">Ninguém</option>{V.mentores().map((m) => <option key={m.id} value={m.id}>{m.apelido}, {jogo.idade(m)} anos</option>)}</select></label>
                <details className="base-especial"><summary>{j.aprendizado ? `${jogo.treino.nome(j.aprendizado, j)}: ${Math.round(j.aprendizado.feito * 100)}%` : 'Ensinar posição ou característica'}</summary><TreinoJogador jogo={jogo} j={j} aoMudar={atualizar} /></details></div>
              <div className="ba-bloco"><h3>No sub-20</h3>{n ? <dl className="ba-numeros"><div><dt>Jogos</dt><dd>{n.jogos}</dd></div><div><dt>Gols</dt><dd>{n.gols}</dd></div><div><dt>Assistências</dt><dd>{n.assist}</dd></div><div><dt>Nota média</dt><dd>{dec(media20(j))}</dd></div></dl> : <p className="mudo">Ainda não jogou. O sub-20 joga a cada duas semanas.</p>}
                <div className="base-caminho" title={`Geral ${o}. A base acelera até ${BASE.ritmo.ate}`}><i style={{ width: `${Math.min(100, (o / BASE.ritmo.ate) * 100)}%` }} className={o >= BASE.ritmo.ate ? 'cheio' : ''} /></div><small className="mudo">{o >= BASE.ritmo.ate ? 'Já passou do ponto em que a base acelera.' : `Cresce rápido aqui até o geral ${BASE.ritmo.ate}.`}</small></div>
            </div>
            <footer className="linha-acoes"><button className={`btn${c.id === 'suba' || c.id === 'empreste' ? ' primario' : ''}`} title={`Salário ao subir: ${dinheiro(jogo.salarioAoSubir(j))} por mês`} onClick={() => { void confirmar(perguntaDeSubir(jogo, j), 'Promover').then((s) => { if (s) agir(jogo.promoverDaBase(j.id)); }); }}>Promover ao profissional</button><button className="btn" onClick={() => setDispensar(j)}>Dispensar</button></footer>
          </section>);
      })()}
      {dispensar && <div className="veu" onClick={() => setDispensar(null)}><div className="janela estreita" role="dialog" aria-label={`Dispensar ${dispensar.apelido}`} onClick={(e) => e.stopPropagation()}><h2>Dispensar {dispensar.apelido}?</h2><p>Ele deixa a base e não volta.</p><div className="linha-acoes"><button className="btn perigo" onClick={() => { agir(jogo.dispensarDaBase(dispensar.id)); setDispensar(null); }}>Dispensar</button><button className="btn" onClick={() => setDispensar(null)}>Ficar com ele</button></div></div></div>}
    </div>
  );
}

type Aba = 'garotos' | 'cacar' | 'copinha' | 'crias';
/** A base inteira: os garotos, os olheiros pelo mundo, o torneio de janeiro e quem já saiu daqui. */
export function BaseTela(p: PropsTela) {
  const { jogo, atualizar } = p, clube = jogo.clubeDoGestor()!, fichas = jogo.caca.cartas.length, [aba, setAba] = useState<Aba>(fichas ? 'cacar' : 'garotos'), fil = jogo.estado.filosofiaBase ?? 'livre', n = jogo.base().length;
  useEffect(() => { const f = (e: Event) => setAba((e as CustomEvent<Aba>).detail); window.addEventListener('base-aba', f); return () => window.removeEventListener('base-aba', f); }, []);
  return (
    <div className="base-tela">
      <header className="base-topo">
        <div><h1>Base <Ajuda>{`Até o geral ${BASE.ritmo.ate} os garotos evoluem rápido aqui; depois precisam de jogos no profissional. Quem faz ${BASE.sai} anos sem subir é liberado. A comissão conhece cada um com o tempo e nos jogos.`}</Ajuda></h1><p>{n} de {BASE.maximo} vagas. Estrutura nível {clube.nivelBase}.</p></div>
        <Segmentado opcoes={[{ v: 'garotos', rotulo: 'Garotos' }, { v: 'cacar', rotulo: fichas ? `Caçar talentos (${fichas})` : 'Caçar talentos' }, { v: 'copinha', rotulo: jogo.copinha.nome(true) }, { v: 'crias', rotulo: 'Crias da casa' }]} valor={aba} aoMudar={(v) => setAba(v as Aba)} />
        <label className="base-filosofia" title={BASE.filosofias.find((f) => f.id === fil)?.texto}>A base procura <select value={fil} onChange={(e) => { jogo.estado.filosofiaBase = e.target.value; atualizar(); }}>{BASE.filosofias.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
      </header>
      {aba === 'garotos' ? <Garotos {...p} /> : aba === 'cacar' ? <CacarTalentos {...p} /> : aba === 'copinha' ? <Copinha {...p} /> : <Crias {...p} />}
    </div>
  );
}
