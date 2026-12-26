use std::fs;
use std::path::PathBuf;

use crate::models::PersistedStore;

const KEYRING_SERVICE: &str = "BugCloud";
pub const KEY_CLIENT_SECRET: &str = "google_client_secret";
pub const KEY_ACCESS_TOKEN: &str = "google_access_token";
pub const KEY_REFRESH_TOKEN: &str = "google_refresh_token";
pub const KEY_TOKEN_EXPIRY: &str = "google_token_expiry";

pub fn store_path() -> Result<PathBuf, String> {
    let base = dirs::config_dir()
        .or_else(dirs::data_dir)
        .ok_or_else(|| "Não foi possível localizar a pasta %APPDATA% do usuário.".to_string())?;
    let dir = base.join("BugCloud");
    fs::create_dir_all(&dir).map_err(|e| format!("Falha ao criar pasta de dados: {e}"))?;
    Ok(dir.join("store.json"))
}

pub fn load_store() -> PersistedStore {
    let path = match store_path() {
        Ok(p) => p,
        Err(_) => return PersistedStore::default(),
    };
    if !path.exists() {
        let mut store = PersistedStore::default();
        store.drive_account.has_client_secret = get_secret(KEY_CLIENT_SECRET).is_some();
        return store;
    }
    match fs::read_to_string(&path) {
        Ok(content) => {
            let mut store: PersistedStore = serde_json::from_str(&content).unwrap_or_default();
            store.drive_account.has_client_secret = get_secret(KEY_CLIENT_SECRET).is_some();
            store
        }
        Err(_) => PersistedStore::default(),
    }
}

pub fn save_store(store: &PersistedStore) -> Result<(), String> {
    let path = store_path()?;
    let tmp_path = path.with_extension("json.tmp");
    let json = serde_json::to_string_pretty(store)
        .map_err(|e| format!("Falha ao serializar dados: {e}"))?;
    fs::write(&tmp_path, json).map_err(|e| format!("Falha ao gravar arquivo temporário: {e}"))?;
    fs::rename(&tmp_path, &path).map_err(|e| format!("Falha ao finalizar gravação atômica: {e}"))?;
    Ok(())
}

pub fn set_secret(key: &str, value: &str) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, key)
        .map_err(|e| format!("Falha ao acessar Windows Credential Manager: {e}"))?;
    entry
        .set_password(value)
        .map_err(|e| format!("Falha ao salvar segredo '{key}': {e}"))
}

pub fn get_secret(key: &str) -> Option<String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, key).ok()?;
    entry.get_password().ok().filter(|s| !s.is_empty())
}

pub fn delete_secret(key: &str) {
    if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, key) {
        let _ = entry.delete_credential();
    }
}
