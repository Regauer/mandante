// Evita abrir uma janela de console junto com o jogo no Windows (versão final).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    mandante_lib::run()
}
