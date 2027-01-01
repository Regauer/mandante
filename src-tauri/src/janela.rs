//! Tela cheia e carreira num arquivo só, para levar a outro computador.
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager, WebviewWindow};

const SEM_JANELA: u32 = 0x0800_0000;

#[tauri::command]
pub fn tela_cheia(window: WebviewWindow, ligar: bool) -> Result<(), String> {
    window.set_fullscreen(ligar).map_err(|e| e.to_string())?;
    if !ligar {
        window.maximize().map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Copia a carreira, compactada, para a Área de Trabalho. A carreira do jogo não muda.
#[tauri::command(async)]
pub fn exportar_carreira(app: AppHandle, nome: String, arquivo: String) -> Result<String, String> {
    let nome = crate::nome_seguro(&nome)?;
    let arquivo = format!("{}.mandante", crate::nome_seguro(&arquivo)?);
    let pasta = crate::pasta_saves(&app)?;
    if !pasta.join(format!("{nome}.json")).exists() {
        return Err("Carreira não encontrada".into());
    }
    let tar = PathBuf::from(std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".into())).join("System32\\tar.exe");
    // roda dentro da pasta das carreiras, com nomes curtos: acento no nome do usuário do Windows não atrapalha
    let fim = Command::new(tar)
        .current_dir(&pasta)
        .args(["-czf", "envio.tmp", &format!("{nome}.json")])
        .creation_flags(SEM_JANELA)
        .output()
        .map_err(|e| e.to_string())?;
    let feito = pasta.join("envio.tmp");
    if !fim.status.success() {
        let _ = fs::remove_file(&feito);
        return Err(String::from_utf8_lossy(&fim.stderr).into_owned());
    }
    let mesa = app.path().desktop_dir().map_err(|e| e.to_string())?;
    let copiou = fs::copy(&feito, mesa.join(&arquivo)).map_err(|e| e.to_string());
    let _ = fs::remove_file(&feito);
    copiou.map(|_| arquivo)
}
