/** Carreira que vem de outro computador: abre o arquivo .mandante (tar compactado) ou o .json puro e guarda como carreira nova. */
import { invoke } from '@tauri-apps/api/core';
import * as saves from './persistencia';

const texto = (b: Uint8Array) => new TextDecoder().decode(b);
/** Conteúdo do primeiro arquivo de um tar: o tamanho fica em octal, na posição 124 do cabeçalho de 512 bytes. */
export function doTar(b: Uint8Array): Uint8Array {
  let p = 0;
  while (p + 512 <= b.length) {
    const tam = parseInt(texto(b.subarray(p + 124, p + 136)).replace(/[^0-7]/g, '') || '0', 8), tipo = String.fromCharCode(b[p + 156] || 48);
    if (tipo === '0' && tam > 0) return b.subarray(p + 512, p + 512 + tam);
    p += 512 + Math.ceil(tam / 512) * 512;
  }
  throw new Error('o arquivo está incompleto');
}
export async function lerArquivo(bytes: Uint8Array): Promise<string> {
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = doTar(new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  return texto(bytes);
}
/** Confere se é uma carreira e guarda com um nome livre. Nunca grava por cima de outra. */
export async function importarCarreira(f: File): Promise<string> {
  const json = await lerArquivo(new Uint8Array(await f.arrayBuffer())); let c: { gestor?: { nome?: string; clubeId?: string | null }; clubes?: Record<string, { nomeCurto: string }>; temporada?: number; arquivo?: string };
  try { c = JSON.parse(json); } catch { throw new Error('este arquivo não é uma carreira do Mandante'); }
  if (!c.gestor?.nome || !c.clubes || !c.temporada) throw new Error('este arquivo não é uma carreira do Mandante');
  const nome = await saves.nomeLivre(c.gestor.nome), clube = c.gestor.clubeId ? c.clubes[c.gestor.clubeId]?.nomeCurto : undefined; c.arquivo = nome;
  await saves.salvar(nome, `${c.gestor.nome} — ${clube ?? 'sem clube'} — temporada ${c.temporada}`, JSON.stringify(c)); return nome;
}
/** Põe a carreira na Área de Trabalho, pronta para mandar a alguém. Devolve o nome do arquivo. */
export async function exportarCarreira(nome: string, quem: string, clube: string): Promise<string> {
  const arquivo = saves.nomeArquivo(`Mandante ${quem} ${clube}`); if (saves.noTauri()) return invoke('exportar_carreira', { nome, arquivo });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await saves.carregar(nome)])); a.download = `${arquivo}.json`; a.click(); return a.download;
}
