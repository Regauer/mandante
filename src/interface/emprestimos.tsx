/** Empréstimos: quem está com você, quem você cedeu e quem vale pedir. */
import { useMemo, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { CartaoJogador } from './cartao-jogador';
import { CampoDinheiro } from './campo-dinheiro';
import { NomeClube, Vazio, irParaTela } from './componentes';
import { FotoJogador } from './foto';

export function EmprestimosTela({ jogo, abrirJogador, atualizar }: { jogo: Jogo; abrirJogador: (j: Jogador) => void; atualizar: () => void }) {
  const n = jogo.negocios, comigo = n.emprestadosParaMim(), fora = n.emprestadosPorMim(), aberta = !!jogo.mercado.janelaAtual(), olheiros = jogo.olheiros.lista();
  const sugeridos = useMemo(() => (aberta && olheiros.length ? n.sugestoes(4 + 2 * olheiros.reduce((s, o) => s + o.nivel, 0)) : []), [jogo, jogo.estado.dia, aberta, olheiros.length]);
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);
  return (
    <>
      {retorno && <p className={`retorno ${retorno.ok ? 'pos' : 'neg'}`}>{retorno.motivo}</p>}
      {!comigo.length && !fora.length && !sugeridos.length ? <Vazio icone="emprestimos" titulo="Nenhum empréstimo agora" acoes={[{ nome: 'Procurar jogador', ir: () => irParaTela('mercado'), principal: true }, { nome: 'Emprestar um garoto', ir: () => irParaTela('elenco') }]}>{aberta ? olheiros.length ? 'Nenhum reserva do seu nível disponível hoje. Pela ficha de qualquer jogador você pede ou oferece um empréstimo.' : 'Com um olheiro contratado, os reforços indicados aparecem aqui.' : 'A janela está fechada. Quando ela abrir, os olheiros indicam reforços aqui.'}</Vazio> : <>
      <div className="grade grade-2" style={{ marginBottom: 18 }}>
        <section className="bloco"><h2>Jogando com você</h2>
          {comigo.length === 0 ? <p className="mudo">Ninguém ainda.</p> : comigo.map((j) => (
            <Emprestado key={j.id} jogo={jogo} j={j} abrirJogador={abrirJogador} avisar={(r) => { setRetorno(r); atualizar(); }} />))}
        </section>
        <section className="bloco"><h2>Cedidos por você</h2>
          {fora.length === 0 ? <p className="mudo">Ninguém ainda.</p> : fora.map((j) => (
            <div key={j.id} className="linha-emprestimo"><FotoJogador jogo={jogo} j={j} tamanho={46} /><button className="link" onClick={() => abrirJogador(j)}><strong>{j.apelido}</strong></button><span className="seta-emp" title={`Está no ${jogo.clube(j.clubeId!).nomeCurto}`}>→ <NomeClube clube={jogo.clube(j.clubeId!)} tamanho={24} curto /></span><span className="mudo">{j.temporada.jogos} {j.temporada.jogos === 1 ? 'jogo' : 'jogos'}, {j.temporada.gols} {j.temporada.gols === 1 ? 'gol' : 'gols'}</span><button className="btn mini" title="Encerra o empréstimo antes da hora" onClick={() => { setRetorno(n.chamarDeVolta(j.id)); atualizar(); }}>Trazer por {dinheiro(n.taxaDeRetorno(j))}</button></div>))}
        </section>
      </div>
      <h2>Indicados pelos olheiros para empréstimo</h2>
      {!aberta ? <p className="vazio">A janela está fechada. As sugestões voltam quando ela abrir.</p> : !olheiros.length ? <p className="vazio">Sem olheiro, ninguém indica reforços. Contrate um em Procurar jogador, ou pesquise e peça o empréstimo pela ficha.</p> : sugeridos.length === 0 ? <p className="vazio">Nenhum reserva do seu nível disponível agora.</p>
        : <div className="cartoes">{sugeridos.map((j) => <CartaoJogador key={j.id} jogo={jogo} j={j} interesse="Aceita vir" aoAbrir={() => abrirJogador(j)} aoObservar={() => { jogo.mercado.alternarObservado(j.id); atualizar(); }} />)}</div>}</>}
    </>
  );
}

/** Quem está emprestado ao clube: quanto falta para voltar, o preço de compra e a conversa para baixar esse preço. */
function Emprestado({ jogo, j, abrirJogador, avisar }: { jogo: Jogo; j: Jogador; abrirJogador: (j: Jogador) => void; avisar: (r: { ok: boolean; motivo: string }) => void }) {
  const n = jogo.negocios, x = j.emprestimo!, dono = jogo.clube(x.donoId), falta = Math.max(0, jogo.estado.calendario.fimTemporada - jogo.estado.dia), [aberta, setAberta] = useState(false), [valor, setValor] = useState(x.opcao ?? n.opcaoJusta(j)), [fala, setFala] = useState<string | null>(null);
  const propor = () => { const r = n.proporOpcao(j.id, valor); setFala(r.motivo); if (r.contra) setValor(r.contra); if (r.ok) { setAberta(false); avisar(r); } };
  return (
    <div className={`emp-cartao${falta <= 15 ? ' urgente' : ''}`}>
      <FotoJogador jogo={jogo} j={j} tamanho={56} />
      <div><button className="link" onClick={() => abrirJogador(j)}><strong>{j.apelido}</strong></button><span className="mudo">do <NomeClube clube={dono} tamanho={18} curto />, você paga {Math.round(x.paga * 100)}% do salário</span><span>{j.temporada.jogos} {j.temporada.jogos === 1 ? 'jogo' : 'jogos'}, {j.temporada.gols} {j.temporada.gols === 1 ? 'gol' : 'gols'}</span></div>
      <div className="emp-prazo"><b className={falta <= 15 ? 'neg' : ''}>{falta} {falta === 1 ? 'dia' : 'dias'}</b><small>para voltar</small></div>
      <div className="emp-acoes">
        {x.opcao ? <button className="btn primario" onClick={() => avisar(n.exercerOpcao(j.id))}>Comprar por {dinheiro(x.opcao)}</button> : <span className="mudo">Sem preço de compra</span>}
        <button className="btn" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>{x.opcao ? 'Negociar o preço' : 'Combinar um preço'}</button>
      </div>
      {aberta && <div className="emp-mesa"><CampoDinheiro rotulo={`Quanto você paga para ficar com ${j.apelido}`} valor={valor} aoMudar={setValor} aoEnviar={propor} /><button className="btn primario" onClick={propor}>Propor</button></div>}
      {fala && aberta && <p className="emp-fala">“{fala}”<small>{dono.nomeCurto}</small></p>}
    </div>
  );
}
