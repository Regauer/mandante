/**
 * Saves. No aplicativo (Tauri) os arquivos são gravados pelo Rust na pasta de dados do app,
 * com gravação atômica e rodízio de cópias. Fora do Tauri (só durante o desenvolvimento) usa o armazenamento do navegador.
 */
import { invoke } from '@tauri-apps/api/core';

export interface InfoSave { nome: string; resumo: string; modificado: number; tamanho: number }

export const noTauri = (): boolean => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

// Navegador (só desenvolvimento): IndexedDB, porque uma carreira passa de 30 MB e o localStorage não comporta duas.
function banco<T>(modo: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((ok, erro) => {
    const a = indexedDB.open('mandante-saves', 1);
    a.onupgradeneeded = () => a.result.createObjectStore('saves');
    a.onerror = () => erro(a.error);
    a.onsuccess = () => { const t = a.result.transaction('saves', modo), r = f(t.objectStore('saves')); t.oncomplete = () => { a.result.close(); ok(r.result as T); }; t.onerror = t.onabort = () => { a.result.close(); erro(t.error); }; };
  });
}
type Guardado = { info: InfoSave; conteudo: string };

export async function salvar(nome: string, resumo: string, conteudo: string): Promise<void> {
  if (noTauri()) return invoke('salvar_jogo', { nome, resumo, conteudo });
  await banco('readwrite', (o) => o.put({ info: { nome, resumo, modificado: Date.now(), tamanho: conteudo.length }, conteudo } satisfies Guardado, nome));
}

const TAMANHO_ENVIO = 4 << 20;
/** Devolve a vez à tela e volta logo em seguida (setTimeout repetido espera 4 ms à toa). */
export const folga = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** Roda um caminho em passos sem parar a tela: no máximo `fatia` ms por vez. */
export async function aosPoucos<T>(g: Generator<void, T>, fatia = 10): Promise<T> {
  for (;;) { const t = performance.now(); let r: IteratorResult<void, T>; do r = g.next(); while (!r.done && performance.now() - t < fatia); if (r.done) return r.value; await folga(); }
}
/**
 * Salva sem parar a tela: transforma a carreira em texto aos poucos (até `fatia` ms por vez) e manda ao Rust em blocos de bytes.
 * Se a carreira mudar no meio (`versao` diferente), começa de novo; depois de algumas tentativas, faz de uma vez.
 */
export async function salvarAosPoucos(nome: string, resumo: string, partes: () => Iterable<string>, versao: () => unknown, desistir: () => boolean = () => false, espera: () => Promise<void> | null = () => null, fatia = 5): Promise<{ bytes: number; ms: number; tentativas: number } | null> {
  const cod = new TextEncoder(), t0 = performance.now();
  for (let tentativa = 1; ; tentativa++) {
    for (let p = espera(); p; p = espera()) await p;
    const v = versao(), semPausa = tentativa > 4, blocos: Uint8Array[] = []; let junto: Uint8Array[] = [], n = 0, bytes = 0, mudou = false, t = performance.now(), maior = 0;
    const fecha = () => { if (!n) return; const b = new Uint8Array(n); let p = 0; for (const x of junto) { b.set(x, p); p += x.length; } blocos.push(b); junto = []; n = 0; };
    for (const p of partes()) {
      const b = cod.encode(p); junto.push(b); n += b.length; bytes += b.length; if (n >= TAMANHO_ENVIO) fecha();
      const gasto = performance.now() - t; if (gasto < fatia || semPausa) continue;
      maior = Math.max(maior, gasto); await folga(); if (desistir()) return null; if (versao() !== v) { mudou = true; break; } t = performance.now();
    }
    if (mudou) { await new Promise((r) => setTimeout(r, 250)); continue; }
    fecha();
    if (noTauri()) {
      for (let i = 0; i < blocos.length; i++) await invoke('salvar_parte', blocos[i], { headers: { nome, primeira: i ? '0' : '1' } });
      await invoke('salvar_fim', { nome, resumo, bytes });
    } else await salvar(nome, resumo, await new Blob(blocos as BlobPart[]).text());
    return { bytes, ms: Math.round(performance.now() - t0), tentativas: tentativa };
  }
}

export async function carregar(nome: string): Promise<string> {
  if (noTauri()) return invoke('carregar_jogo', { nome });
  const c = (await banco<Guardado | undefined>('readonly', (o) => o.get(nome)))?.conteudo ?? localStorage.getItem(`save:${nome}`);
  if (!c) throw new Error('Save não encontrado.');
  return c;
}

export async function listar(): Promise<InfoSave[]> {
  if (noTauri()) return invoke('listar_saves');
  const lista = (await banco<Guardado[]>('readonly', (o) => o.getAll())).map((x) => x.info);
  for (let i = 0; i < localStorage.length; i++) { // saves guardados antes da mudança
    const k = localStorage.key(i)!; if (!k.startsWith('save-info:')) continue;
    const x = JSON.parse(localStorage.getItem(k)!) as InfoSave; if (!lista.some((y) => y.nome === x.nome)) lista.push(x);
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
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'carreira';
}

/** Nome ainda não usado por outra carreira: duas carreiras do mesmo gestor nunca gravam uma por cima da outra. */
export async function nomeLivre(texto: string): Promise<string> {
  const base = nomeArquivo(texto).slice(0, 48), usados = new Set((await listar().catch(() => [] as InfoSave[])).map((s) => s.nome.replace(/-auto$/, '').toLowerCase()));
  for (let i = 1; ; i++) { const n = i === 1 ? base : `${base}-${i}`; if (!usados.has(n.toLowerCase())) return n; }
}

