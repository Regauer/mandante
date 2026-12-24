/** Escudos e selos de competição desenhados pelo jogo, para clubes e copas sem imagem no pacote. */
const FORMAS: Record<string, string> = {
  classico: 'M32 3 L58 9 V34 C58 52 46 62 32 69 C18 62 6 52 6 34 V9 Z',
  suico: 'M6 8 Q20 12 32 4 Q44 12 58 8 V40 C58 56 44 63 32 69 C20 63 6 56 6 40 Z',
  reto: 'M7 5 H57 V44 C57 58 45 64 32 69 C19 64 7 58 7 44 Z',
  redondo: 'M32 7 A29 29 0 1 1 31.9 7 Z',
  oval: 'M32 3 C50 3 56 18 56 36 C56 54 46 69 32 69 C18 69 8 54 8 36 C8 18 14 3 32 3 Z',
  losango: 'M32 3 L59 36 L32 69 L5 36 Z',
  coroa: 'M6 14 L15 5 L24 12 L32 4 L40 12 L49 5 L58 14 V42 C58 56 46 63 32 69 C18 63 6 56 6 42 Z',
};
const SIMBOLOS: Record<string, string> = {
  estrela: 'M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.2L12 17.7l-6.4 3.5L7 14 1.7 9l7.2-.9z',
  estrelas:
    'M12 1l1.6 3.3 3.6.5-2.6 2.5.6 3.6L12 9.200l-3.200 1.700.600-3.600L6.800 4.800l3.600-.500zM5 12l1.400 2.900 3.200.500-2.300 2.200.500 3.200L5 19.300l-2.800 1.500.500-3.200L.400 15.400l3.200-.500zM19 12l1.400 2.900 3.200.500-2.300 2.200.500 3.200-2.800-1.500-2.800 1.500.500-3.200-2.300-2.200 3.200-.500z',
  chama:
    'M13 1c1 4-3 6-3 9 0 1 .6 1.800 1.500 1.800 1.500 0 2-1.500 1.700-3C17 11 20 14 19.500 17.500 19 21 16 23 12 23s-7.500-2.500-7.500-6.500C4.500 10 11 8 13 1z',
  arvore: 'M12 1l6 8h-3l5 7h-6.500v6h-3v-6H4l5-7H6z',
  ancora:
    'M12 1a3 3 0 0 1 1.400 5.600V9H17v2.500h-3.600v7.300c2.800-.500 4.600-2.300 5.100-4.600L16.500 15l3.500-4.500 3 5-2-.300C20.200 19.500 16.700 22.500 12 23c-4.700-.500-8.200-3.500-9-7.800l-2 .300 3-5L7.500 15l-2-.800c.500 2.300 2.300 4.100 5.100 4.600v-7.300H7V9h3.600V6.600A3 3 0 0 1 12 1z',
  onda: 'M1 8c3-4 6-4 8.500-1.500S15 9 18 6c2-1.500 4-1.500 5 0-3 0-4 2-6 3.500-3 2-6 1.500-8.500-.500S4 7 1 8zm0 6c3-4 6-4 8.500-1.500S15 15 18 12c2-1.500 4-1.500 5 0-3 0-4 2-6 3.500-3 2-6 1.500-8.500-.500S4 13 1 14zm0 6c3-4 6-4 8.500-1.500S15 21 18 18c2-1.500 4-1.500 5 0-3 0-4 2-6 3.500-3 2-6 1.500-8.500-.500S4 19 1 20z',
  torre:
    'M5 2h3v2.500h2.500V2h3v2.500H16V2h3v7l-2 2v8h2v3H5v-3h2v-8L5 9zm5.500 12v5h3v-5a1.500 1.500 0 0 0-3 0z',
  coroa: 'M1.500 6l5.500 5L12 3l5 8 5.500-5-2.200 12H3.700zM4 20h16v2.500H4z',
  sol: 'M12 6.500a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11zM11 0h2v4.500h-2zm0 19.500h2V24h-2zM0 11h4.500v2H0zm19.500 0H24v2h-4.500zM4.200 2.800l3.200 3.200L6 7.400 2.800 4.200zM18 16.600l3.200 3.200-1.400 1.400-3.200-3.200zM2.800 19.800L6 16.600 7.400 18l-3.200 3.200zM16.600 6l3.200-3.200 1.400 1.400L18 7.400z',
  raio: 'M14 1L4 13.500h6L8 23l12-14h-7z',
  montanha: 'M9 5l5 8 2.500-3.500L23.500 21H.500zM9 9l-2 4 2-1 1.500 1.500z',
  engrenagem:
    'M10 1h4l.600 3 2 .900 2.600-1.700 2.700 2.700L20.200 8.500l.800 2 3 .600v3.800l-3 .600-.800 2 1.700 2.600-2.700 2.700-2.600-1.700-2 .900L14 25h-4l-.600-3-2-.900-2.600 1.700-2.700-2.700 1.700-2.600-.800-2-3-.600v-3.800l3-.600.800-2L2.100 5.900l2.700-2.700 2.600 1.700 2-.900zM12 8.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z',
  ave: 'M12 6c1-2.500 3.500-2.500 4.500-1l2 .800-2 1c0 1-.300 1.700-.700 2.300L23.500 8c-.500 5-4 8-8 8.500l2.500 5.500-6-3.500L6 22l2.500-5.500c-4-.500-7.500-3.500-8-8.500l8.500 2.500C10.500 9.500 11.500 8 12 6z',
  navio:
    'M11 2v11H3zm2-1c5 3 7 7 7.500 12H13zM1.500 15h21L19 21.500c-1.500 1-3 1-4.500 0-1.500 1-3.500 1-5 0-1.500 1-3 1-4.500 0z',
  bola: 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22zm0 6.500L7.700 10.600l1.600 5h5.400l1.600-5zM11 3l-4.500 1.700L7 7l4-1.300zm2 0v2.700L17 7l.500-2.300zM3.200 11l.300 4.500L6 15l-.600-4zm17.600 0l-2.200 0-.600 4 2.500.500zM9 18l-1 2 4 1.300 4-1.300-1-2z',
  lua: 'M15 1.500A11 11 0 1 0 22.500 16 9 9 0 0 1 15 1.500zM18 5l1 2.200 2.400.300-1.800 1.600.500 2.400L18 10.300l-2.100 1.200.500-2.400-1.800-1.600 2.400-.300z',
  diamante: 'M6 3h12l5 6.500L12 22 1 9.500zM8 5L6 9h12l-2-4z',
  folha:
    'M21.500 2C10 2 3 7 3 14c0 2 .700 3.600 1.700 4.800L2 22l1.500 1L6.300 20C14 23 22 16 21.500 2zM17 6.500C13 9 9.500 12.500 7 17c1-5.500 5-9 10-10.500z',
};
const LISTA_FORMAS = Object.keys(FORMAS),
  LISTA_SIMBOLOS = Object.keys(SIMBOLOS),
  PADROES = ['liso', 'listras', 'faixa', 'diagonal', 'metades', 'quartos', 'aro', 'horizontais'];

const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h ^ (h >>> 15)) >>> 0;
};
function luz(cor: string): number {
  const n = parseInt(cor.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16) || 0;
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
const legivel = (cor: string, fundo: string) =>
  Math.abs(luz(cor) - luz(fundo)) > 0.28 ? cor : luz(fundo) > 0.55 ? '#141b2d' : '#ffffff';
const guardados = new Map<string, string>();
const guardar = (chave: string, svg: () => string) => {
  let u = guardados.get(chave);
  if (!u) guardados.set(chave, (u = `data:image/svg+xml,${encodeURIComponent(svg())}`));
  return u;
};

function campo(padrao: string, a: string, b: string): string {
  const f = `<rect width="64" height="72" fill="${a}"/>`,
    r = (x: number, y: number, w: number, h: number) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${b}"/>`;
  if (padrao === 'listras') return f + r(13, 0, 8, 72) + r(28, 0, 8, 72) + r(43, 0, 8, 72);
  if (padrao === 'horizontais') return f + r(0, 14, 64, 9) + r(0, 32, 64, 9) + r(0, 50, 64, 9);
  if (padrao === 'faixa') return f + r(0, 25, 64, 22);
  if (padrao === 'diagonal') return `${f}<path d="M-4 52L52 -4h20L-4 72z" fill="${b}"/>`;
  if (padrao === 'metades') return f + r(32, 0, 32, 72);
  if (padrao === 'quartos') return f + r(32, 0, 32, 36) + r(0, 36, 32, 36);
  return f;
}

/** `desenho` = "forma|padrão|símbolo"; sem ele, sai da sigla e do nome da cidade. */
export function urlEscudoDesenhado(
  c: { sigla: string; cores: [string, string]; cidade?: string; desenho?: string },
  comSigla: boolean,
): string {
  const h = hash(`${c.sigla}${c.cidade ?? ''}`);
  const [forma, padrao, simbolo] = c.desenho?.split('|') ?? [
    LISTA_FORMAS[h % 7],
    PADROES[(h >>> 4) % PADROES.length],
    LISTA_SIMBOLOS[(h >>> 9) % LISTA_SIMBOLOS.length],
  ];
  const [a, b] = c.cores;
  return guardar(`${forma}|${padrao}|${simbolo}|${a}|${b}|${comSigla ? c.sigla : ''}`, () => {
    const d = FORMAS[forma] ?? FORMAS.classico,
      aro = padrao === 'aro',
      tinta = legivel(b, a),
      misto = !aro && padrao !== 'liso';
    const y = comSigla ? 29 : 36,
      placa =
        misto || aro
          ? `<circle cx="32" cy="${y}" r="${aro ? 18 : 15.5}" fill="${aro ? tinta : a}"${aro ? '' : ` stroke="${tinta}" stroke-width="2"`}/>`
          : '';
    const lado = misto ? 21 : aro ? 25 : 30,
      k = lado / 24,
      corSimbolo = aro ? a : tinta;
    const letra = comSigla
      ? `<rect x="0" y="48" width="64" height="12.500" fill="${tinta}"/><text x="32" y="58" text-anchor="middle" font-family="Bahnschrift,Arial,sans-serif" font-weight="700" font-size="11" letter-spacing=".6" fill="${a}">${c.sigla.slice(0, 4).replace(/[<&>]/g, '')}</text>`
      : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 72" width="128" height="144"><defs><clipPath id="c"><path d="${d}"/></clipPath><linearGradient id="g" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".2"/></linearGradient></defs><g clip-path="url(#c)">${campo(padrao, a, b)}${placa}<path transform="translate(${32 - lado / 2} ${y - lado / 2}) scale(${k})" d="${SIMBOLOS[simbolo] ?? SIMBOLOS.bola}" fill="${corSimbolo}" fill-rule="evenodd"/>${letra}<rect width="64" height="72" fill="url(#g)"/></g><path d="${d}" fill="none" stroke="#0b1220" stroke-width="4.500" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${luz(a) > luz(tinta) ? a : tinta}" stroke-width="2.200" stroke-linejoin="round"/></svg>`;
  });
}

const TACA =
  'M6 2h12v3h4c0 5-2 8-5.500 8.500A6 6 0 0 1 13.500 16v3H17v3H7v-3h3.500v-3a6 6 0 0 1-3-2.500C4 13 2 10 2 5h4zM4.200 7c.300 2 1.100 3.300 2.200 4L6 7zm15.600 0H18l-.400 4c1.100-.700 1.900-2 2.200-4z';
/** Selo de uma competição sem logo: taça para copas, bola para ligas, com cor própria. */
export function urlSelo(chave: string, copa: boolean): string {
  return guardar(`selo|${chave}`, () => {
    const h = hash(chave),
      m = h % 360,
      m2 = (m + 35 + ((h >>> 9) % 60)) % 360,
      formas = copa
        ? [
            'M32 2L60 18V46L32 62L4 46V18z',
            'M32 3A29 29 0 1 1 31.900 3z',
            'M8 6H56V36C56 50 44 58 32 62C20 58 8 50 8 36z',
          ]
        : [
            'M32 2L58 12V34C58 50 46 58 32 62C18 58 6 50 6 34V12z',
            'M12 5H52L60 32L52 59H12L4 32z',
            'M32 3A29 29 0 1 1 31.900 3z',
          ],
      d = formas[(h >>> 5) % 3];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="hsl(${m} 72% 46%)"/><stop offset="1" stop-color="hsl(${m2} 78% 24%)"/></linearGradient></defs><path d="${d}" fill="url(#g)" stroke="#fff" stroke-opacity=".85" stroke-width="2.500" stroke-linejoin="round"/><path transform="translate(${copa ? 15 : 16} ${copa ? 13 : 15}) scale(${copa ? 1.42 : 1.33})" d="${copa ? TACA : SIMBOLOS.bola}" fill="${copa ? `hsl(45 90% ${68 + ((h >>> 3) % 14)}%)` : '#fff'}" fill-rule="evenodd"/></svg>`;
  });
}
