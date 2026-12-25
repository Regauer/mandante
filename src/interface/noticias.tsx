/** O jornal: uma manchete grande, duas chamadas com foto, o resto em linhas por dia e um quadro com números ao lado. */
import { useMemo, useState } from 'react';
import { ETIQUETA, Etiqueta, Imagem, Realce } from './recado';
import { artilheirosDaLiga, maioresNegocios, noticias, type Noticia } from '../aplicacao/jornal';
import { dinheiro } from '../aplicacao/jogo';
import { formatarData, formatarDataCurta } from '../nucleo/tempo/datas';
import { Escudo, Segmentado } from './componentes';
import { FotoJogador } from './foto';
import { grupoDoDia } from './caixa';
import type { PropsTela } from './telas';

const CADERNOS: { v: string; rotulo: string; serve: (n: Noticia) => boolean }[] = [
  { v: 'tudo', rotulo: 'Tudo', serve: (n) => n.peso >= 2 }, { v: 'meu', rotulo: 'Seu clube', serve: (n) => n.meu }, { v: 'jogos', rotulo: 'Jogos', serve: (n) => n.caderno === 'jogos' }, { v: 'mercado', rotulo: 'Mercado', serve: (n) => n.caderno === 'mercado' },
];
const POR_VEZ = 14;

export function Jornal({ jogo, abrirJogador, abrirPartida }: PropsTela) {
  const [filtro, setFiltro] = useState('tudo'), [quantas, setQuantas] = useState(POR_VEZ), hoje = jogo.estado.dia, meu = jogo.estado.gestor.clubeId;
  const todas = useMemo(() => noticias(jogo), [jogo, hoje, meu]), visiveis = todas.filter(CADERNOS.find((c) => c.v === filtro)!.serve), negocios = maioresNegocios(jogo), goleadores = artilheirosDaLiga(jogo);
  // as três primeiras: o mais importante dos últimos dez dias, sem repetir o rosto
  const recentes = visiveis.filter((n) => n.dia >= (visiveis[0]?.dia ?? 0) - 10).sort((a, b) => b.peso - a.peso || b.dia - a.dia), capa: Noticia[] = []; for (const n of recentes) { if (capa.length === 3) break; if (!capa.some((c) => (c.il.jogador && c.il.jogador === n.il.jogador) || (c.caderno === n.caderno && c.caderno === 'jogos' && c.meu === n.meu))) capa.push(n); }
  const [manchete, ...chamadas] = capa, resto = visiveis.filter((n) => !capa.includes(n)), vistas = resto.slice(0, quantas), grupos = [...new Set(vistas.map((n) => grupoDoDia(n.dia, hoje)))];
  const abrir = (n: Noticia) => { const p = n.partidaId ? jogo.estado.partidas.find((x) => x.id === n.partidaId) : null; if (p) abrirPartida(p); else if (n.il.jogador && jogo.estado.jogadores[n.il.jogador.id]) abrirJogador(n.il.jogador); };
  const nomes = (n: Noticia) => [n.il.jogador?.apelido, ...n.il.clubes.map((c) => c.nomeCurto)];
  return (
    <>
      <header className="jornal-topo"><h2>Jornal</h2><Segmentado opcoes={CADERNOS.map((c) => ({ v: c.v, rotulo: c.rotulo }))} valor={filtro} aoMudar={(v) => { setFiltro(v); setQuantas(POR_VEZ); }} /></header>
      {!manchete ? <p className="cx-vazio">Nada por aqui ainda. As notícias chegam conforme os jogos acontecem.</p> : (
        <div className="jornal">
          <div>
            <button className={`jornal-manchete tom-${ETIQUETA[manchete.il.assunto].tom}`} onClick={() => abrir(manchete)}><Imagem jogo={jogo} i={manchete.il} tamanho={190} /><span><small><Etiqueta assunto={manchete.il.assunto} /> {formatarData(manchete.dia)}</small><strong>{manchete.titulo}</strong><span><Realce texto={manchete.texto} nomes={nomes(manchete)} /></span></span></button>
            {chamadas.length > 0 && <div className="jornal-chamadas">{chamadas.map((n) => <button key={n.id} onClick={() => abrir(n)}><Imagem jogo={jogo} i={n.il} tamanho={88} /><span><small><Etiqueta assunto={n.il.assunto} /> {formatarDataCurta(n.dia)}</small><strong>{n.titulo}</strong><span><Realce texto={n.texto} nomes={nomes(n)} /></span></span></button>)}</div>}
            {grupos.map((g) => <section key={g} className="jornal-dia"><h3>{g}</h3>{vistas.filter((n) => grupoDoDia(n.dia, hoje) === g).map((n) => <button key={n.id} className={n.meu ? 'do-meu' : ''} onClick={() => abrir(n)}><Imagem jogo={jogo} i={n.il} tamanho={54} /><span><strong>{n.titulo}</strong><small><Realce texto={n.texto} nomes={nomes(n)} /></small></span><time>{formatarDataCurta(n.dia)}</time></button>)}</section>)}
            {resto.length > quantas && <button className="btn" onClick={() => setQuantas((q) => q + POR_VEZ)}>Mais notícias</button>}
          </div>
          <aside className="jornal-lado">
            {negocios.length > 0 && <section className="bloco"><h3>Maiores negócios</h3>{negocios.map((t) => { const j = jogo.estado.jogadores[t.jogadorId]; return <button key={`${t.dia}${t.jogadorId}`} onClick={() => j && abrirJogador(j)}>{j && <FotoJogador jogo={jogo} j={j} tamanho={40} />}<span><strong>{j?.apelido ?? t.nome}</strong><small>{t.deId && jogo.estado.clubes[t.deId] && <><Escudo clube={jogo.clube(t.deId)} tamanho={18} /> → </>}<Escudo clube={jogo.clube(t.paraId)} tamanho={18} /></small></span><b className="num">{dinheiro(t.valor)}</b></button>; })}</section>}
            {goleadores.length > 0 && <section className="bloco"><h3>Artilheiros da sua liga</h3>{goleadores.map(({ j, valor }) => <button key={j.id} onClick={() => abrirJogador(j)}><FotoJogador jogo={jogo} j={j} tamanho={40} /><span><strong>{j.apelido}</strong><small>{j.clubeId && <><Escudo clube={jogo.clube(j.clubeId)} tamanho={18} /> {jogo.clube(j.clubeId).nomeCurto}</>}</small></span><b className="num">{valor}</b></button>)}</section>}
          </aside>
        </div>
      )}
    </>
  );
}
