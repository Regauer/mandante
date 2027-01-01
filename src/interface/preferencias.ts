/** Preferências do jogo: valem para todas as carreiras e ficam guardadas neste computador. */
import { invoke } from '@tauri-apps/api/core';
import { useSyncExternalStore } from 'react';

export interface Preferencias {
  // básicas
  salvarAuto: 'partida' | 'semana' | 'mes' | 'nunca';
  texto: 'normal' | 'grande' | 'enorme';
  /** Ocupa a tela inteira, sem a barra do Windows. */
  telaCheia: boolean;
  som: boolean; sonsMenu: boolean; volume: number;
  /** Cenas de título, contratação e fim de temporada. */
  momentos: 'todos' | 'titulos' | 'nenhum';
  /** Recados novos aparecem no canto da tela. */
  avisos: boolean;
  versao?: number;
  vel: number; modo: 'momentos' | 'corrido'; camera: 'campo' | 'perto';
  // avançadas
  animacoes: boolean; entrada: boolean; replay: boolean; cursor: boolean; confirmarSaida: boolean;
  nomes: 'bola' | 'todos'; rastro: boolean; sinais: boolean; /** Linhas de defesa e triângulos desenhados por cima do campo (só o desenho: os movimentos são sempre os mesmos). */ linhas: boolean; /** Linha do impedimento e quem está à frente dela. */ impedimento: boolean; pecas: 'pequenas' | 'medias' | 'grandes';
  chances: 'grandes' | 'normal' | 'todas';
  /** Jogador cansado: o jogo sugere a troca ou faz sozinho. */
  trocas: 'sugerir' | 'auto' | 'nada';
  /** A partida ao vivo para sozinha quando isto acontece no seu time. */
  pararLesao: boolean; pararExpulsao: boolean;
}
export const PADRAO: Preferencias = {
  salvarAuto: 'partida', texto: 'normal', telaCheia: true, som: true, sonsMenu: true, momentos: 'todos', avisos: true, volume: 70, vel: 1, modo: 'corrido', camera: 'campo',
  animacoes: true, entrada: true, replay: true, cursor: true, confirmarSaida: false, nomes: 'bola', rastro: true, sinais: true, linhas: false, impedimento: true, pecas: 'medias', chances: 'normal', trocas: 'sugerir', pararLesao: true, pararExpulsao: true,
};
const CHAVE = 'mandante-config', ANTIGA = 'mandante-partida';

function ler(): Preferencias {
  try {
    const p = { ...PADRAO, ...JSON.parse(localStorage.getItem(ANTIGA) ?? '{}'), ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') } as Preferencias;
    // a partir da versão 2 das preferências o jogo corrido é o padrão; quem escolher outro modo depois disso fica com a escolha
    if ((p.versao ?? 1) < 2) { p.modo = 'corrido'; p.versao = 2; }
    return { ...p, vel: Math.min(5, Math.max(1, Math.round(Number(p.vel) || 1))), camera: p.camera === 'perto' ? 'perto' : 'campo' };
  } catch { return PADRAO; }
}
let atual = ler();
const ouvintes = new Set<() => void>();

export const prefs = (): Preferencias => atual;
export function mudarPrefs(p: Partial<Preferencias>) {
  atual = { ...atual, ...p };
  try { localStorage.setItem(CHAVE, JSON.stringify(atual)); } catch { /* sem armazenamento */ }
  aplicarPrefs(); ouvintes.forEach((f) => f());
}
export function usePrefs(): Preferencias { return useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, prefs); }

let telaAgora: boolean | null = null;
/** O que vale para a tela inteira vira classe no documento; o estilo faz o resto. */
export function aplicarPrefs() {
  const c = document.documentElement.classList;
  c.toggle('sem-animacao', !atual.animacoes); c.toggle('cursor-padrao', !atual.cursor);
  if (telaAgora !== atual.telaCheia) { telaAgora = atual.telaCheia; if ('__TAURI_INTERNALS__' in window) void invoke('tela_cheia', { ligar: atual.telaCheia }).catch(() => {}); }
  c.toggle('texto-grande', atual.texto === 'grande'); c.toggle('texto-enorme', atual.texto === 'enorme');
}

