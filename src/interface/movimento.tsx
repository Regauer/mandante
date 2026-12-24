/** Movimento que conta alguma coisa: números que mudam, o calendário correndo e os avisos do que acabou de acontecer. */
import { useEffect, useRef, useState } from 'react';
import { destinoMensagem } from '../aplicacao/conselhos';
import type { Jogo } from '../aplicacao/jogo';
import type { Mensagem } from '../nucleo/entidades/tipos';
import type { Conquista } from '../aplicacao/conquistas';
import { formatarData } from '../nucleo/tempo/datas';
import { RostoRemetente } from './caixa';
import { Brindes } from './historico';
import { Icone } from './icones';
import { prefs } from './preferencias';

const parado = () =>
  !prefs().animacoes || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Caminha do valor anterior até o novo. Sem animações ligadas, vai direto. */
function useCaminho(alvo: number, ms: number): number {
  const [v, setV] = useState(alvo),
    atual = useRef(alvo);

  useEffect(() => {
    const de = atual.current;
    if (de === alvo) return;
    if (parado()) {
      atual.current = alvo;
      setV(alvo);
      return;
    }
    const t0 = performance.now();
    let quadro = 0;
    const passo = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      atual.current = k === 1 ? alvo : de + (alvo - de) * (1 - (1 - k) ** 3);
      setV(atual.current);
      if (k < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    const fim = setTimeout(() => {
      atual.current = alvo;
      setV(alvo);
    }, ms + 120);
    return () => {
      cancelAnimationFrame(quadro);
      clearTimeout(fim);
    };
  }, [alvo, ms]);
  return v;
}

/** Número que corre até o novo valor e acende em verde ou vermelho conforme subiu ou caiu. */
export function Valor({ n, formato }: { n: number; formato: (n: number) => string }) {
  const v = useCaminho(n, 700);
  const antes = useRef(n);
  const [sinal, setSinal] = useState('');

  useEffect(() => {
    if (antes.current === n) return;
    setSinal(n > antes.current ? 'subiu' : 'caiu');
    antes.current = n;
    const t = setTimeout(() => setSinal(''), 1400);
    return () => clearTimeout(t);
  }, [n]);
  return <span className={`valor-vivo ${sinal}`}>{formato(Math.round(v))}</span>;
}

/** A data do placar passa dia a dia até onde a carreira avançou. */
export function DataViva({ dia }: { dia: number }) {
  const d = Math.round(useCaminho(dia, 520));
  return (
    <span key={d} className={d === dia ? undefined : 'data-passando'}>
      {formatarData(d)}
    </span>
  );
}

export type AvisoTela = { id: string; msg?: Mensagem; texto?: string; erro?: boolean };

/** Recados novos que não abriram janela viram avisos no canto. O que já estava na caixa ao abrir a carreira não conta. */
export function useAvisos(jogo: Jogo) {
  const [lista, setLista] = useState<AvisoTela[]>([]);
  const vistas = useRef<Set<string> | null>(null),
    n = useRef(0);

  const mostrar = (a: Omit<AvisoTela, 'id'>) =>
    setLista((l) =>
      [...l.filter((x) => !x.texto || x.texto !== a.texto), { ...a, id: `t${n.current++}` }].slice(
        -8,
      ),
    );

  const colher = () => {
    const caixa = jogo.estado.caixa,
      v = vistas.current;
    if (v) {
      const novas = caixa.filter(
        (m) => !v.has(m.id) && !m.lida && !m.importante && destinoMensagem(m) !== 'noticia',
      );
      if (novas.length && prefs().avisos) {
        setLista((l) => [...l, ...novas.slice(-4).map((m) => ({ id: m.id, msg: m }))].slice(-8));
      }
    }
    if (!v || (caixa.length && !v.has(caixa[caixa.length - 1].id))) {
      vistas.current = new Set(caixa.map((m) => m.id));
    }
  };
  return {
    lista,
    mostrar,
    colher,
    fechar: (id: string) => setLista((l) => l.filter((x) => x.id !== id)),
  };
}

function Aviso({
  jogo,
  a,
  aoFechar,
  aoAbrir,
}: {
  jogo: Jogo;
  a: AvisoTela;
  aoFechar: () => void;
  aoAbrir: (m: Mensagem) => void;
}) {
  const [saindo, setSaindo] = useState(false);
  const [segurando, setSegurando] = useState(false);

  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (saindo) {
      const t = setTimeout(aoFechar, 220);
      return () => clearTimeout(t);
    }
    if (segurando || a.erro) return;
    const t = setTimeout(() => setSaindo(true), a.msg ? 5200 : 2600);
    return () => clearTimeout(t);
  }, [saindo, segurando]);
  const m = a.msg;

  return (
    <div
      className={`aviso-tela ${saindo ? 'saindo' : ''} ${a.erro ? 'erro-tela' : ''}`}
      onMouseEnter={() => setSegurando(true)}
      onMouseLeave={() => setSegurando(false)}
    >
      <button
        className="aviso-corpo"
        onClick={() => {
          if (m) aoAbrir(m);
          setSaindo(true);
        }}
      >
        {m ? (
          <RostoRemetente jogo={jogo} m={m} tamanho={42} />
        ) : (
          <i className="aviso-ok">
            <Icone nome={a.erro ? 'multa' : 'salvar'} tamanho={20} />
          </i>
        )}
        <span>
          {m && <small>{m.remetente?.nome ?? 'Clube'}</small>}
          <strong>{m?.titulo ?? a.texto}</strong>
        </span>
      </button>
      <button className="aviso-x" aria-label="Fechar aviso" onClick={() => setSaindo(true)}>
        ✕
      </button>
    </div>
  );
}

/** Pilha de avisos no canto: conquistas primeiro, depois até três recados por vez. */
export function Avisos({
  jogo,
  lista,
  brindes,
  aoFechar,
  aoFecharBrinde,
  aoAbrir,
}: {
  jogo: Jogo;
  lista: AvisoTela[];
  brindes: Conquista[];
  aoFechar: (id: string) => void;
  aoFecharBrinde: (id: string) => void;
  aoAbrir: (m: Mensagem) => void;
}) {
  return (
    <div className="avisos-tela" aria-live="polite">
      {brindes.length > 0 && <Brindes itens={brindes} aoFechar={aoFecharBrinde} />}
      {lista.slice(0, 3).map((a) => (
        <Aviso key={a.id} jogo={jogo} a={a} aoFechar={() => aoFechar(a.id)} aoAbrir={aoAbrir} />
      ))}
      {lista.length > 3 && <p className="avisos-mais">Mais {lista.length - 3} em Notificações</p>}
    </div>
  );
}
