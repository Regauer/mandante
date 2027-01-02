/** Olheiros: quem está procurando, o que procura e o que já achou. É o que o mercado mostra antes de qualquer pesquisa. */
import { confirmar } from './confirmar';
import { Ajuda } from './dicas';
import { useEffect, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { REGRAS_OLHEIROS } from '../aplicacao/olheiros';
import { NOME_POSICAO, POSICOES, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { CartaoJogador } from './cartao-jogador';
import { Icone } from './icones';
import { Rosto } from './rosto';

const quando = (d: number) => (d <= 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`);

export function PainelOlheiros({ jogo, abrirJogador, atualizar }: { jogo: Jogo; abrirJogador: (j: Jogador) => void; atualizar: () => void }) {
  const o = jogo.olheiros, lista = o.lista(), achados = o.achados(), precisa = o.necessidades().slice(0, 3), clube = jogo.clubeDoGestor()!;
  const [contratando, setContratando] = useState(false);
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);
  const agir = (f: () => void) => { f(); atualizar(); };
  // abrir a tela apaga o aviso de novidades do menu
  useEffect(() => { o.marcarVisto(); }, [o, jogo.estado.dia]);
  const grupos = new Map<string, typeof achados>();
  // o que chegou no último relatório vem primeiro, num grupo só dele: antes o nome novo sumia no meio dos antigos
  const maisNovo = Math.max(...achados.map((x) => x.a.dia)), novo = (dia: number) => dia > maisNovo - 7 && achados.some((x) => x.a.dia <= maisNovo - 7);
  for (const x of achados) { if (novo(x.a.dia)) { const k = 'Novos nesta semana'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k)!.push(x); continue; } if (!grupos.has(x.a.motivo)) grupos.set(x.a.motivo, []); grupos.get(x.a.motivo)!.push(x); }

  return (
    <div className="olheiros">
      <div className="olheiros-equipe">
        {lista.map((x) => { const n = o.nivel(x); return (
          <section key={x.id} className="olheiro">
            <Rosto semente={x.pessoa.semente} idade={x.pessoa.idade} feminino={x.pessoa.feminino} roupa={clube.cores[0]} tamanho={64} />
            <div className="olheiro-quem"><strong>{x.pessoa.nome}</strong><span className="mudo" title={`Procura joias: ${REGRAS_OLHEIROS.alcances[n.alcance].toLowerCase()}`}>Olheiro {n.nome.toLowerCase()} · {dinheiro(n.salario)}/mês</span><span className="olheiro-nivel" role="img" aria-label={`Nível ${n.nivel} de 5`}>{[1, 2, 3, 4, 5].map((k) => <i key={k} className={k <= n.nivel ? 'on' : ''} />)}</span></div>
            <div className="olheiro-missao">
              <label>Procurar <select value={x.posicao} onChange={(e) => agir(() => o.definirMissao(x.id, e.target.value as Posicao | 'auto', x.perfil))}><option value="auto">O que o clube precisa</option>{POSICOES.map((p) => <option key={p} value={p}>{NOME_POSICAO[p]}</option>)}</select></label>
              <label title={x.perfil === 'reserva' ? 'Um pouco abaixo do seu titular, e que aceite ficar no banco' : undefined}>Tipo <select value={x.perfil} onChange={(e) => agir(() => o.definirMissao(x.id, x.posicao, e.target.value))}>{REGRAS_OLHEIROS.perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
            </div>
            <div className="olheiro-fim"><span>{x.ultimo ? `Último relatório: ${x.ultimo.n} ${x.ultimo.n === 1 ? 'nome novo' : 'nomes novos'}. ` : ''}Próximo {quando(x.proximo - jogo.estado.dia)}</span><button className="link" onClick={async () => { if (await confirmar(`Dispensar ${x.pessoa.nome}? O clube paga o último mês de salário.`, 'Dispensar', true)) agir(() => o.dispensar(x.id)); }}>Dispensar</button></div>
          </section>
        ); })}
        {lista.length < REGRAS_OLHEIROS.maximo && !contratando && <button className="olheiro-novo" onClick={() => setContratando(true)}><Icone nome="buscar" /> Contratar {lista.length ? 'outro ' : 'um '}olheiro</button>}
      </div>
      {contratando && (
        <section className="bloco"><h2>Quem aceita trabalhar com você</h2>
          <div className="linha-acoes">{o.candidatos().map((c) => <button key={c.nivel} className="btn" onClick={() => { setRetorno(o.contratar(c.nivel)); setContratando(false); atualizar(); }}>{c.nome} · {dinheiro(c.salario)}/mês</button>)}<button className="link" onClick={() => setContratando(false)}>Agora não</button></div>
          <Ajuda>Olheiro melhor acha mais nomes, erra menos e viaja mais longe atrás de joias: os dois primeiros níveis só olham o país, o terceiro olha o continente e os dois últimos, o mundo.</Ajuda>
        </section>
      )}
      {retorno && <p className={`retorno ${retorno.ok ? 'pos' : 'neg'}`}>{retorno.motivo}</p>}

      {precisa.length > 0 && lista.length > 0 && achados.length === 0 && <p className="olheiros-precisa"><strong>O que o time precisa:</strong> {precisa.map((n) => o.textoNecessidade(n)).join('. ')}.</p>}

      {lista.length === 0
        ? <p className="vazio">Sem olheiro. Contrate um ou pesquise acima.</p>
        : achados.length === 0
          ? <p className="vazio">Nenhum achado ainda. O próximo relatório sai {quando(Math.min(...lista.map((x) => x.proximo)) - jogo.estado.dia)}.</p>
          : [...grupos].map(([motivo, l]) => (
            <section key={motivo} className="achados"><h2>{motivo} <small className="mudo">{l.length}</small></h2>
              <div className="cartoes">{l.map(({ j, a }) => (
                <div key={j.id} className="achado">
                  <CartaoJogador jogo={jogo} j={j} aoAbrir={() => abrirJogador(j)} aoObservar={() => agir(() => jogo.mercado.alternarObservado(j.id))} />
                  <div className="achado-pe"><span className="mudo">{jogo.estado.dia - a.dia < 7 ? 'Achado esta semana' : `Achado há ${jogo.estado.dia - a.dia} dias`}{grupos.get('Novos nesta semana')?.some((x) => x.j.id === j.id) && `. ${a.motivo}`}{j.posicao !== a.posicao && <b> Joga também de {a.posicao}</b>}</span><button className="link" onClick={() => agir(() => o.descartar(j.id))}>Não interessa</button></div>
                </div>
              ))}</div>
            </section>
          ))}
    </div>
  );
}
