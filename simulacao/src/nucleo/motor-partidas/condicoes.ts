/** Condições realistas da partida (chuva, calor, altitude, gramado e viagem). Opcional: sem elas, o motor é exatamente o de sempre. Parâmetros e fontes em dados/condicoes.json. */
import C from '../../../dados/condicoes.json';

export type Chuva = 'nao' | 'leve' | 'forte';

export interface Condicoes {
  chuva: Chuva;
  temperatura: number;
  altitude: number;

  /** 0 a 100 */
  gramado: number;

  /** metros que cada time subiu para jogar e quilômetros que viajou: [mandante, visitante] */
  subiu: [number, number];
  viagem: [number, number];
}
type Vontade = Partial<Record<'curto' | 'longo' | 'conduzir' | 'driblar' | 'cruzar', number>>;

export interface EfeitoCondicoes {
  curto: number;
  conduzir: number;
  vontade: Vontade;
  rebote: number;
  chuteLonge: number;
  falta: number;
  lesao: number;
  ritmo: number;
  atrito: number;

  /** por time: pontos de atributo, desgaste, fôlego perdido na viagem e chance a menos nos duelos */
  time: [Lado, Lado];
}

interface Lado {
  bonus: number;
  cansa: number;
  folego: number;
  duelo: number;
}
const faixa = (km: number) => (km >= C.viagem.muitoLonga ? 2 : km >= C.viagem.longa ? 1 : 0);

export function efeitoDasCondicoes(c: Condicoes): EfeitoCondicoes {
  const e: EfeitoCondicoes = {
    curto: 0,
    conduzir: 0,
    vontade: {},
    rebote: 1,
    chuteLonge: 1,
    falta: 1,
    lesao: 1,
    ritmo: 1,
    atrito: 1,
    time: [0, 1].map(() => ({ bonus: 0, cansa: 1, folego: 0, duelo: 0 })) as [Lado, Lado],
  };

  const soma = (v: Vontade) => {
    for (const [k, x] of Object.entries(v)) {
      e.vontade[k as keyof Vontade] = (e.vontade[k as keyof Vontade] ?? 1) * x!;
    }
  };
  const ch = c.chuva === 'forte' ? C.chuvaForte : c.chuva === 'leve' ? C.chuvaLeve : null;

  if (ch) {
    e.curto += ch.curto;
    e.conduzir += ch.conduzir;
    soma(ch.vontade);
    e.rebote *= ch.rebote;
    e.chuteLonge *= ch.chuteLonge;
    e.falta *= ch.falta;
    e.atrito *= ch.atrito;
    for (const t of e.time) {
      t.cansa *= ch.cansa;
    }
  }

  if (c.gramado < C.gramado.ruim) {
    const g = C.gramadoRuim;
    const k = Math.min(1, (C.gramado.ruim - c.gramado) / 25 + 0.4);
    e.curto += g.curto * k;
    e.conduzir += g.conduzir * k;
    soma(Object.fromEntries(Object.entries(g.vontade).map(([a, v]) => [a, 1 + (v - 1) * k])));
    e.lesao *= 1 + (g.lesao - 1) * k;
    e.atrito *= 1 + (g.atrito - 1) * k;
  }

  if (c.temperatura > C.calor.desde) {
    const k = Math.min(C.calor.maximo, 1 + (c.temperatura - C.calor.desde) * C.calor.cansaPorGrau);
    for (const t of e.time) {
      t.cansa *= k;
    }
    if (c.temperatura >= C.calor.desde + 4) {
      e.curto += C.calor.curto;
      e.ritmo *= C.calor.ritmo;
    }
  }
  if (c.temperatura <= C.frio.ate) e.lesao *= C.frio.lesao;
  const alto = Math.max(0, c.altitude - C.altitude.desde) / 1000;

  if (alto) {
    e.chuteLonge *= 1 + C.altitude.chuteLongePorMil * alto;
    for (const t of e.time) {
      t.cansa *= 1 + C.altitude.cansaTodos * alto;
    }
  }

  ([0, 1] as const).forEach((l) => {
    const t = e.time[l];
    const sobe = c.altitude > C.altitude.desde ? Math.max(0, c.subiu[l] - 500) / 1000 : 0;
    t.bonus -= C.altitude.pontosPorMil * sobe;
    t.cansa *= 1 + C.altitude.cansaPorMil * sobe;
    const f = faixa(c.viagem[l]);
    t.folego += C.viagem.folego[f];
    t.duelo += C.viagem.duelo[f];
  });
  return e;
}

/** Uma frase curta por coisa que pesa hoje, para o gestor se preparar. */
export function lerCondicoes(c: Condicoes, lado: 0 | 1 | null): string[] {
  const r: string[] = [];

  if (c.chuva === 'forte') {
    r.push(
      'Chuva forte: a bola prende. Bola longa e chute de fora rendem mais, condução e toque curto rendem menos.',
    );
  }
  if (c.chuva === 'leve') r.push('Chuva fraca: a bola corre mais e o goleiro solta mais rebote.');

  if (c.gramado < C.gramado.ruim) {
    r.push('Gramado ruim: domínio e drible ficam mais difíceis e o risco de lesão sobe.');
  }

  if (c.temperatura > C.calor.desde + 3) {
    r.push(
      `Calor de ${Math.round(c.temperatura)} °C: os dois times cansam mais. Pressão alta custa caro.`,
    );
  }
  if (c.temperatura <= C.frio.ate) r.push('Frio forte: cuidado com lesão muscular.');

  if (c.altitude > C.altitude.desde) {
    const s = lado === null ? Math.max(...c.subiu) : c.subiu[lado];
    r.push(
      s > 800
        ? `Altitude de ${Math.round(c.altitude / 10) * 10} m: ${
            lado === null ? 'quem veio de baixo' : 'seu time'
          } cansa antes. Guarde trocas para o fim.`
        : `Altitude de ${Math.round(c.altitude / 10) * 10} m: o rival sente mais que você.`,
    );
  }

  if (lado !== null && c.viagem[lado] >= C.viagem.longa) {
    r.push(
      `Viagem de ${Math.round(c.viagem[lado] / 100) * 100} km: o time entra um pouco menos descansado.`,
    );
  }
  return r;
}

/** Sorteia o tempo do lugar e do mês. `u` devolve números de 0 a 1 com semente. `geo`: latitude, longitude e altitude. */
export function tempoDoLugar(
  geo: [number, number, number],
  pais: string,
  mes: number,
  reputacao: number,
  u: () => number,
): Pick<Condicoes, 'chuva' | 'temperatura' | 'altitude' | 'gramado'> {
  const [lat, , alt] = geo;
  const m = (mes + (lat > 0 ? 6 : 0)) % 12;
  const seco = C.secos.paises.includes(pais);
  const z = Object.values(C.zonas).find((x) => Math.abs(lat) <= x.ate) ?? C.zonas.temperada;
  const pChuva = seco ? C.secos.chuva : z.chuva[m];

  const chove = u() < pChuva;
  const forte = chove && u() < z.forte;
  const temperatura = Math.round(
    (seco ? C.secos.temp[m] : z.temp[m]) -
      (alt / 1000) * C.esfriaPorMil +
      (u() - 0.5) * 2 * C.variaTemp -
      (chove ? 2 : 0),
  );
  const g = C.gramado;

  return {
    chuva: forte ? 'forte' : chove ? 'leve' : 'nao',
    temperatura,
    altitude: alt,
    gramado: Math.max(
      15,
      Math.min(
        100,
        Math.round(
          g.base + reputacao * g.porReputacao + (u() - 0.5) * 24 - (forte ? g.chuvaTira : 0),
        ),
      ),
    ),
  };
}

/** Quilômetros em linha reta. */
export function distanciaKm(a: [number, number, number], b: [number, number, number]): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * r) / 2) ** 2 +
    Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)));
}
