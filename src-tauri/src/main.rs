// Casca desktop do Iron State. O jogo é o mesmo da versão web; aqui só ficam os saves em arquivo.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::PathBuf;
use tauri::Manager;

fn saves_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("saves");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

// Só letras, números, ponto, hífen e sublinhado: o nome da chave vira nome de arquivo.
fn file_for(app: &tauri::AppHandle, key: &str) -> Result<PathBuf, String> {
    let ok = !key.is_empty() && key.len() <= 120 && !key.starts_with('.')
        && key.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'));
    if !ok {
        return Err(format!("chave de save inválida: {key}"));
    }
    Ok(saves_dir(app)?.join(format!("{key}.json")))
}

#[tauri::command]
fn save_list(app: tauri::AppHandle) -> Result<Vec<(String, String)>, String> {
    let mut out = Vec::new();
    for entry in fs::read_dir(saves_dir(&app)?).map_err(|e| e.to_string())? {
        let path = entry.map_err(|e| e.to_string())?.path();
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        if let (Some(key), Ok(value)) = (path.file_stem().and_then(|s| s.to_str()), fs::read_to_string(&path)) {
            out.push((key.to_string(), value));
        }
    }
    Ok(out)
}

#[tauri::command]
fn save_write(app: tauri::AppHandle, key: String, value: String) -> Result<(), String> {
    let path = file_for(&app, &key)?;
    // Grava num temporário e renomeia: uma queda no meio não corrompe o save anterior.
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, value).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_delete(app: tauri::AppHandle, key: String) -> Result<(), String> {
    let path = file_for(&app, &key)?;
    if path.exists() {
        fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

// Abre no navegador do sistema apenas páginas https do Wikimedia (créditos das fotos).
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    let host = url.strip_prefix("https://").and_then(|r| r.split(['/', '?', '#']).next()).unwrap_or("");
    let allowed = ["wikimedia.org", "wikipedia.org", "creativecommons.org"];
    if !allowed.iter().any(|d| host == *d || host.ends_with(&format!(".{d}"))) {
        return Err("endereço não permitido".into());
    }
    std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn().map(|_| ()).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![save_list, save_write, save_delete, open_url])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Iron State");
}
