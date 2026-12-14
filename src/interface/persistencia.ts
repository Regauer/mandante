/**
 * Saves. No aplicativo (Tauri) os arquivos são gravados pelo Rust na pasta de dados do app,
 * com gravação atômica e rodízio de cópias. Fora do Tauri (só durante o desenvolvimento) usa localStorage.
 */
import { invoke } from '@tauri-apps/api/core';

export interface InfoSave { nome: string; resumo: string; modificado: number; tamanho: number }

const noTauri = (): boolean => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export async function salvar(nome: string, resumo: string, conteudo: string): Promise<void> {
  if (noTauri()) return invoke('salvar_jogo', { nome, resumo, conteudo });
  localStorage.setItem(`save:${nome}`, conteudo);
  localStorage.setItem(`save-info:${nome}`, JSON.stringify({ nome, resumo, modificado: Date.now(), tamanho: conteudo.length }));
}

export async function carregar(nome: string): Promise<string> {
  if (noTauri()) return invoke('carregar_jogo', { nome });
  const c = localStorage.getItem(`save:${nome}`);
  if (!c) throw new Error('Save não encontrado.');
  return c;
}

export async function listar(): Promise<InfoSave[]> {
  if (noTauri()) return invoke('listar_saves');
  const lista: InfoSave[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('save-info:')) lista.push(JSON.parse(localStorage.getItem(k)!));
  }
  return lista.sort((a, b) => b.modificado - a.modificado);
}

export async function excluir(nome: string): Promise<void> {
  if (noTauri()) return invoke('excluir_save', { nome });
  localStorage.removeItem(`save:${nome}`);
  localStorage.removeItem(`save-info:${nome}`);
}

export function nomeArquivo(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'carreira';
}
