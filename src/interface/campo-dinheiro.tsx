/**
 * Campo de dinheiro: número grande, com pontos enquanto digita. Clicar seleciona tudo, e dá para escrever "2,5 mi" ou "800 mil".
 * Embaixo, teclas quadradas para montar o valor com o mouse: a primeira começa um número novo, "000" multiplica por mil e ⌫ apaga o último algarismo.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const comPontos = (n: number) => Math.round(n).toLocaleString('pt-BR');
/** "1.500.000", "1500000", "2,5 mi", "800 mil", "3m" ou "90k" em reais. */
export function lerDinheiro(t: string): number {
  const s = t.toLowerCase().replace(/r\$/g, '').trim(),
    m = s.match(/^([\d.,]+)\s*(mil|k|mi|milh(?:ão|ao|ões|oes)|m|bi)\b/);
  if (m) {
    const n =
      Number(
        /,/.test(m[1])
          ? m[1].replace(/\./g, '').replace(',', '.')
          : /^\d{1,3}(\.\d{3})+$/.test(m[1])
            ? m[1].replace(/\./g, '')
            : m[1],
      ) || 0;
    return Math.round(n * (m[2] === 'mil' || m[2] === 'k' ? 1e3 : m[2] === 'bi' ? 1e9 : 1e6));
  }
  return Number(s.replace(/,\d{0,2}$/, '').replace(/\D/g, '')) || 0;
}
/** Passo dos botões conforme o tamanho do valor. */
export const passoDe = (v: number) =>
  v >= 5e7
    ? 1e6
    : v >= 1e7
      ? 5e5
      : v >= 1e6
        ? 1e5
        : v >= 2e5
          ? 1e4
          : v >= 4e4
            ? 5e3
            : v >= 5e3
              ? 1e3
              : 500;

export function CampoDinheiro({
  valor,
  aoMudar,
  rotulo,
  passo,
  min = 0,
  max = 9.99e9,
  vazio = '0',
  aoEnviar,
  compacto = false,
  teclas = false,
}: {
  /** já aparece com as teclas abertas */ teclas?: boolean;
  valor: number;
  aoMudar: (v: number) => void;
  rotulo: string;
  passo?: number;
  min?: number;
  max?: number;
  vazio?: string;
  aoEnviar?: () => void;
  compacto?: boolean;
}) {
  const [texto, setTexto] = useState<string | null>(null),
    campo = useRef<HTMLInputElement>(null),
    resto = useRef<number | null>(null),
    caixa = useRef<HTMLDivElement>(null),
    comeca = useRef(true),
    [abertas, setAbertas] = useState(teclas),
    rel = useRef(0),
    agora = useRef(valor);
  agora.current = valor;
  const prende = (v: number) => Math.min(max, Math.max(min, v)),
    muda = (v: number) => {
      agora.current = prende(v);
      aoMudar(agora.current);
    };
  // depois de pôr os pontos, o cursor continua ao lado do mesmo algarismo
  useLayoutEffect(() => {
    const c = campo.current;
    if (resto.current === null || !c) return;
    let i = c.value.length,
      n = resto.current;
    while (i > 0 && n > 0) {
      i--;
      if (/\d/.test(c.value[i])) n--;
    }
    c.setSelectionRange(i, i);
    resto.current = null;
  });
  const digita = (t: string, cursor: number) => {
    if (/[a-zç,]/i.test(t.replace(/r\$/gi, ''))) {
      setTexto(t);
      muda(lerDinheiro(t));
      return;
    }
    resto.current = t.slice(cursor).replace(/\D/g, '').length;
    const d = t.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    setTexto(d ? comPontos(Number(d)) : '');
    muda(Number(d) || 0);
  };
  const anda = (s: 1 | -1) => {
    const v = agora.current,
      p = passo ?? passoDe(s < 0 ? v - 1 : v);
    setTexto(null);
    comeca.current = true;
    muda(s > 0 ? Math.floor(v / p) * p + p : Math.ceil(v / p) * p - p);
  };
  const segura = (s: 1 | -1) => {
    anda(s);
    let t = 380;
    const mais = () => {
      anda(s);
      t = Math.max(45, t * 0.78);
      rel.current = window.setTimeout(mais, t);
    };
    rel.current = window.setTimeout(mais, t);
    addEventListener('pointerup', () => clearTimeout(rel.current), { once: true });
    addEventListener('pointercancel', () => clearTimeout(rel.current), { once: true });
  };
  const tecla = (t: string) => {
    const v = comeca.current ? 0 : agora.current,
      n =
        t === '⌫'
          ? Math.floor(agora.current / 10)
          : t === '000'
            ? (comeca.current ? agora.current : v) * 1000
            : v * 10 + Number(t);
    comeca.current = false;
    setTexto(null);
    muda(n > max ? agora.current : n);
  };
  // as teclas ficam com o campo em uso; ir para outro campo de dinheiro passa as teclas para ele
  useEffect(() => {
    if (!abertas || compacto) return;
    const f = (e: FocusEvent | PointerEvent) => {
      const outro = (e.target as Element | null)?.closest?.('.campo-dinheiro');
      if (outro && outro !== caixa.current) setAbertas(false);
    };
    addEventListener('focusin', f);
    addEventListener('pointerdown', f);
    return () => {
      removeEventListener('focusin', f);
      removeEventListener('pointerdown', f);
    };
  }, [abertas, compacto]);
  const botao = (s: 1 | -1) => (
    <button
      type="button"
      className="cd-passo"
      aria-label={s > 0 ? `Aumentar ${rotulo.toLowerCase()}` : `Diminuir ${rotulo.toLowerCase()}`}
      disabled={s > 0 ? valor >= max : valor <= min}
      onPointerDown={(e) => {
        if (e.button === 0) segura(s);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          anda(s);
        }
      }}
    >
      {s > 0 ? '+' : '−'}
    </button>
  );
  return (
    <div
      ref={caixa}
      className={`campo-dinheiro${compacto ? ' compacto' : ''}`}
      onPointerDown={() => setAbertas(true)}
    >
      {!compacto && <span className="cd-rotulo">{rotulo}</span>}
      <div className="cd-linha">
        {!compacto && botao(-1)}
        <label
          onPointerDown={(e) => {
            if (e.target !== campo.current) {
              e.preventDefault();
              campo.current?.focus();
            }
          }}
        >
          <i aria-hidden="true">R$</i>
          <input
            ref={campo}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label={rotulo}
            placeholder={vazio}
            value={texto ?? (valor > 0 || !compacto ? comPontos(valor) : '')}
            onFocus={(e) => {
              const c = e.currentTarget;
              comeca.current = true;
              setAbertas(true);
              setTimeout(() => c.select(), 0);
            }}
            onBlur={() => setTexto(null)}
            onChange={(e) => {
              comeca.current = false;
              digita(e.target.value, e.target.selectionStart ?? e.target.value.length);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
                anda(e.key === 'ArrowUp' ? 1 : -1);
              }
              if (e.key === 'Enter') aoEnviar?.();
            }}
          />
        </label>
        {!compacto && botao(1)}
      </div>
      {!compacto && abertas && (
        <div className="cd-teclas" role="group" aria-label={`Teclas para ${rotulo.toLowerCase()}`}>
          {['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', '000'].map((t) => (
            <button
              key={t}
              type="button"
              className={/\d$/.test(t) && t !== '000' ? '' : 'especial'}
              aria-label={t === '⌫' ? 'Apagar' : t}
              title={t === '000' ? 'Põe três zeros no fim' : undefined}
              onClick={() => tecla(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
