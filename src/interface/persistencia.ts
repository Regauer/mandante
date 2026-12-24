/**
 * Saves. No aplicativo (Tauri) os arquivos são gravados pelo Rust na pasta de dados do app,
 * com gravação atômica e rodízio de cópias. Fora do Tauri (só durante o desenvolvimento) usa o armazenamento do navegador.
 */
import { invoke } from '@tauri-apps/api/core';

export interface InfoSave {
  nome: string;
  resumo: string;
  modificado: number;
  tamanho: number;
}

export const noTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

// Navegador (só desenvolvimento): IndexedDB, porque uma carreira passa de 30 MB e o localStorage não comporta duas.
function banco<T>(modo: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((ok, erro) => {
    const a = indexedDB.open('mandante-saves', 1);
    a.onupgradeneeded = () => a.result.createObjectStore('saves');
    a.onerror = () => erro(a.error);
    a.onsuccess = () => {
      const t = a.result.transaction('saves', modo),
        r = f(t.objectStore('saves'));
      t.oncomplete = () => {
        a.result.close();
        ok(r.result as T);
      };
      t.onerror = t.onabort = () => {
        a.result.close();
        erro(t.error);
      };
    };
  });
}
type Guardado = { info: InfoSave; conteudo: string };

export async function salvar(nome: string, resumo: string, conteudo: string): Promise<void> {
  if (noTauri()) return invoke('salvar_jogo', { nome, resumo, conteudo });
  await banco('readwrite', (o) =>
    o.put(
      {
        info: { nome, resumo, modificado: Date.now(), tamanho: conteudo.length },
        conteudo,
      } satisfies Guardado,
      nome,
    ),
  );
}

export async function carregar(nome: string): Promise<string> {
  if (noTauri()) return invoke('carregar_jogo', { nome });
  const c =
    (await banco<Guardado | undefined>('readonly', (o) => o.get(nome)))?.conteudo ??
    localStorage.getItem(`save:${nome}`);
  if (!c) throw new Error('Save não encontrado.');
  return c;
}

export async function listar(): Promise<InfoSave[]> {
  if (noTauri()) return invoke('listar_saves');
  const lista = (await banco<Guardado[]>('readonly', (o) => o.getAll())).map((x) => x.info);
  for (let i = 0; i < localStorage.length; i++) {
    // saves guardados antes da mudança
    const k = localStorage.key(i)!;
    if (!k.startsWith('save-info:')) continue;
    const x = JSON.parse(localStorage.getItem(k)!) as InfoSave;
    if (!lista.some((y) => y.nome === x.nome)) lista.push(x);
  }
  return lista.sort((a, b) => b.modificado - a.modificado);
}

export async function excluir(nome: string): Promise<void> {
  if (noTauri()) return invoke('excluir_save', { nome });
  await banco('readwrite', (o) => o.delete(nome));
  localStorage.removeItem(`save:${nome}`);
  localStorage.removeItem(`save-info:${nome}`);
}

export function nomeArquivo(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9-_ ]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'carreira'
  );
}

/** Nome ainda não usado por outra carreira: duas carreiras do mesmo gestor nunca gravam uma por cima da outra. */
export async function nomeLivre(texto: string): Promise<string> {
  const base = nomeArquivo(texto).slice(0, 48),
    usados = new Set(
      (await listar().catch(() => [] as InfoSave[])).map((s) =>
        s.nome.replace(/-auto$/, '').toLowerCase(),
      ),
    );
  for (let i = 1; ; i++) {
    const n = i === 1 ? base : `${base}-${i}`;
    if (!usados.has(n.toLowerCase())) return n;
  }
}
