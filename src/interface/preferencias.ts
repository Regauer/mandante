/** Preferências do jogo: valem para todas as carreiras e ficam guardadas neste computador. */
import { useSyncExternalStore } from 'react';

export interface Preferencias {
  // básicas
  salvarAuto: 'partida' | 'semana' | 'mes' | 'nunca';
  texto: 'normal' | 'grande' | 'enorme';
  som: boolean;
  sonsMenu: boolean;
  volume: number;
  /** Cenas de título, contratação e fim de temporada. */
  momentos: 'todos' | 'titulos' | 'nenhum';
  /** Recados novos aparecem no canto da tela. */
  avisos: boolean;
  versao?: number;
  vel: number;
  modo: 'momentos' | 'corrido';
  camera: 'campo' | 'perto';
  // avançadas
  animacoes: boolean;
  entrada: boolean;
  replay: boolean;
  cursor: boolean;
  confirmarSaida: boolean;
  nomes: 'bola' | 'todos';
  rastro: boolean;
  sinais: boolean;
  /** Linhas de defesa e triângulos desenhados por cima do campo (só o desenho: os movimentos são sempre os mesmos). */ linhas: boolean;
  pecas: 'pequenas' | 'medias' | 'grandes';
  chances: 'grandes' | 'normal' | 'todas';
}
export const PADRAO: Preferencias = {
  salvarAuto: 'partida',
  texto: 'normal',
  som: true,
  sonsMenu: true,
  momentos: 'todos',
  avisos: true,
  volume: 70,
  vel: 1,
  modo: 'corrido',
  camera: 'campo',
  animacoes: true,
  entrada: true,
  replay: true,
  cursor: true,
  confirmarSaida: false,
  nomes: 'bola',
  rastro: true,
  sinais: true,
  linhas: false,
  pecas: 'medias',
  chances: 'normal',
};
const CHAVE = 'mandante-config',
  ANTIGA = 'mandante-partida';

function ler(): Preferencias {
  try {
    const p = {
      ...PADRAO,
      ...JSON.parse(localStorage.getItem(ANTIGA) ?? '{}'),
      ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}'),
    } as Preferencias;
    // a partir da versão 2 das preferências o jogo corrido é o padrão; quem escolher outro modo depois disso fica com a escolha
    if ((p.versao ?? 1) < 2) {
      p.modo = 'corrido';
      p.versao = 2;
    }
    return {
      ...p,
      vel: p.vel >= 3 ? 4 : p.vel === 2 ? 2 : 1,
      camera: p.camera === 'perto' ? 'perto' : 'campo',
    };
  } catch {
    return PADRAO;
  }
}
let atual = ler();
const ouvintes = new Set<() => void>();

export const prefs = (): Preferencias => atual;
export function mudarPrefs(p: Partial<Preferencias>) {
  atual = { ...atual, ...p };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(atual));
  } catch {
    /* sem armazenamento */
  }
  aplicarPrefs();
  ouvintes.forEach((f) => f());
}
export function usePrefs(): Preferencias {
  return useSyncExternalStore((f) => {
    ouvintes.add(f);
    return () => {
      ouvintes.delete(f);
    };
  }, prefs);
}

/** O que vale para a tela inteira vira classe no documento; o estilo faz o resto. */
export function aplicarPrefs() {
  const c = document.documentElement.classList;
  c.toggle('sem-animacao', !atual.animacoes);
  c.toggle('cursor-padrao', !atual.cursor);
  c.toggle('texto-grande', atual.texto === 'grande');
  c.toggle('texto-enorme', atual.texto === 'enorme');
}
