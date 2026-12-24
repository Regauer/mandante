//! Casca nativa do jogo: só lê e grava saves. Nenhuma regra de jogo aqui (cap. 25.2).
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::time::UNIX_EPOCH;
use tauri::{AppHandle, Manager};

const COPIAS_AUTO: usize = 3;

#[derive(Serialize)]
struct InfoSave {
    nome: String,
    resumo: String,
    modificado: u64,
    tamanho: u64,
}

fn pasta_saves(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("saves");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// Aceita só letras, números, hífen e sublinhado: impede escrever fora da pasta de saves.
fn nome_seguro(nome: &str) -> Result<String, String> {
    let limpo: String = nome
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(80)
        .collect();
    if limpo.is_empty() {
        Err("Nome de save inválido".into())
    } else {
        Ok(limpo)
    }
}

/// Grava de forma atômica (arquivo temporário + renomear) e, para saves automáticos,
/// mantém as últimas cópias em rodízio.
#[tauri::command]
fn salvar_jogo(app: AppHandle, nome: String, resumo: String, conteudo: String) -> Result<(), String> {
    let dir = pasta_saves(&app)?;
    let nome = nome_seguro(&nome)?;
    let destino = dir.join(format!("{nome}.json"));
    if nome.ends_with("-auto") && destino.exists() {
        for i in (1..COPIAS_AUTO).rev() {
            let de = dir.join(format!("{nome}.{i}.bak"));
            let para = dir.join(format!("{nome}.{}.bak", i + 1));
            if de.exists() {
                let _ = fs::rename(&de, &para);
            }
        }
        let _ = fs::copy(&destino, dir.join(format!("{nome}.1.bak")));
    }
    let tmp = dir.join(format!("{nome}.json.tmp"));
    fs::write(&tmp, conteudo.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &destino).map_err(|e| e.to_string())?;
    fs::write(dir.join(format!("{nome}.info")), resumo.as_bytes()).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn carregar_jogo(app: AppHandle, nome: String) -> Result<String, String> {
    let dir = pasta_saves(&app)?;
    let nome = nome_seguro(&nome)?;
    fs::read_to_string(dir.join(format!("{nome}.json"))).map_err(|e| e.to_string())
}

#[tauri::command]
fn listar_saves(app: AppHandle) -> Result<Vec<InfoSave>, String> {
    let dir = pasta_saves(&app)?;
    let mut lista = Vec::new();
    for entrada in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let entrada = entrada.map_err(|e| e.to_string())?;
        let caminho = entrada.path();
        if caminho.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        let nome = caminho.file_stem().and_then(|s| s.to_str()).unwrap_or("").to_string();
        let meta = entrada.metadata().map_err(|e| e.to_string())?;
        let modificado = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        let resumo = fs::read_to_string(dir.join(format!("{nome}.info"))).unwrap_or_else(|_| nome.clone());
        lista.push(InfoSave { nome, resumo, modificado, tamanho: meta.len() });
    }
    lista.sort_by(|a, b| b.modificado.cmp(&a.modificado));
    Ok(lista)
}

#[tauri::command]
fn excluir_save(app: AppHandle, nome: String) -> Result<(), String> {
    let dir = pasta_saves(&app)?;
    let nome = nome_seguro(&nome)?;
    let _ = fs::remove_file(dir.join(format!("{nome}.info")));
    fs::remove_file(dir.join(format!("{nome}.json"))).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            salvar_jogo, carregar_jogo, listar_saves, excluir_save
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o aplicativo");
}
