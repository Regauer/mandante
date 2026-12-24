/** Negociar quem sai emprestado: parte do salário que o outro clube paga, taxa, opção de compra e minutos em campo. */
import { CampoDinheiro } from './campo-dinheiro';
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { PropostaRecebida } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';

export function MesaEmprestimo({
  jogo,
  p,
  aoMudar,
}: {
  jogo: Jogo;
  p: PropostaRecebida;
  aoMudar: (r: { ok: boolean; motivo: string }) => void;
}) {
  const j = jogo.estado.jogadores[p.jogadorId];
  const c = jogo.clube(p.clubeId);
  const n = jogo.negocios;
  const t = p.emprestimo!;
  const salario = j.contrato?.salario ?? 0;
  const justa = n.opcaoJusta(j);
  const valor = jogo.mercado.valor(j);

  const [paga, setPaga] = useState(Math.round(Math.min(1, t.paga + 0.2) * 100));
  const [taxa, setTaxa] = useState(t.taxa ?? 0);
  const [opcao, setOpcao] = useState(!!t.opcao);
  const [preco, setPreco] = useState(t.opcao ?? justa);
  const [titular, setTitular] = useState(t.papel === 'titular');
  const [fala, setFala] = useState<{ ok: boolean; motivo: string } | null>(null);

  const igual =
    paga === Math.round(t.paga * 100) &&
    taxa === (t.taxa ?? 0) &&
    opcao === !!t.opcao &&
    (!opcao || preco === t.opcao) &&
    titular === (t.papel === 'titular');
  const meses = jogo.mesesRestantesTemporada();

  const propor = () => {
    const r = n.contraproporEmprestimo(p.id, {
      paga: paga / 100,
      papel: titular ? 'titular' : 'rodizio',
      taxa,
      opcao: opcao ? preco : undefined,
    });
    setFala(r);
    const x = jogo.mercado.propostaPorId(p.id);
    if (!x) {
      aoMudar(r);
    } else {
      setPaga(Math.round(x.emprestimo!.paga * 100));
      setTaxa(x.emprestimo!.taxa ?? 0);
      aoMudar({ ok: r.ok, motivo: '' });
    }
  };

  return (
    <div className="mesa-emp">
      <header>
        <Escudo clube={c} tamanho={40} />
        <div>
          <strong>
            {c.nomeCurto} quer {j.apelido} emprestado
          </strong>
          <small>
            {n.descrever(t)}{' '}
            {t.papel === 'titular' ? 'Prometem vaga de titular.' : 'Ele entra no rodízio.'}
          </small>
        </div>
      </header>
      {fala && (
        <p className={`retorno ${fala.ok ? 'pos' : 'neg'}`} role="status">
          {fala.motivo}
        </p>
      )}
      <label className="mesa-faixa">
        <span>Eles pagam do salário</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={paga}
          onChange={(e) => setPaga(Number(e.target.value))}
        />
        <b className="num">{paga}%</b>
      </label>
      <p className="mesa-conta">
        Eles pagam {dinheiro(Math.round((salario * paga) / 100))} por mês e você continua com{' '}
        {dinheiro(Math.round(salario * (1 - paga / 100)))}. Até o fim da temporada, você economiza{' '}
        <b>{dinheiro(Math.round(((salario * paga) / 100) * meses) + taxa)}</b>.
      </p>
      <div className="mesa-linha">
        <span>Taxa à vista</span>
        <div className="chips">
          {[0, 0.01, 0.02, 0.04].map((x) => {
            const v = Math.round((valor * x) / 10000) * 10000;
            return (
              <button
                key={x}
                className={`chip ${taxa === v ? 'ativo' : ''}`}
                onClick={() => setTaxa(v)}
              >
                {v ? dinheiro(v) : 'Sem taxa'}
              </button>
            );
          })}
          <CampoDinheiro
            compacto
            rotulo="Outro valor de taxa"
            vazio="outro"
            valor={taxa}
            aoMudar={setTaxa}
          />
        </div>
      </div>
      <div className="mesa-linha">
        <label className="marcar">
          <input type="checkbox" checked={opcao} onChange={(e) => setOpcao(e.target.checked)} /> Dar
          opção de compra no fim
        </label>
        {opcao && (
          <span>
            <CampoDinheiro
              compacto
              rotulo="Preço da opção de compra"
              valor={preco}
              aoMudar={setPreco}
            />{' '}
            <small className="mudo">
              {preco > justa * 1.25
                ? 'Caro: não ajuda na conversa'
                : 'Bom preço: eles aceitam pagar mais agora'}
            </small>
          </span>
        )}
      </div>
      <label className="marcar">
        <input type="checkbox" checked={titular} onChange={(e) => setTitular(e.target.checked)} />{' '}
        Exigir que ele seja titular
        {t.papel !== 'titular' && <small className="mudo"> (pesa na conta deles)</small>}
      </label>
      <div className="mesa-botoes">
        <button
          className="btn primario"
          onClick={() => aoMudar(jogo.mercado.aceitarProposta(p.id))}
        >
          Aceitar como está
        </button>
        <button className="btn" disabled={igual} onClick={propor}>
          Propor estes termos
        </button>
        <button className="btn" onClick={() => aoMudar(jogo.mercado.recusarProposta(p.id))}>
          Recusar
        </button>
      </div>
    </div>
  );
}
