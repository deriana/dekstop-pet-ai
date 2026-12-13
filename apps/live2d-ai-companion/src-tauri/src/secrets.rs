use keyring::Entry;

const SERVICE_NAME: &str = "ruriru-companion";
const API_KEY_ACCOUNT: &str = "ai-api-key";

fn entry() -> Result<Entry, String> {
    Entry::new(SERVICE_NAME, API_KEY_ACCOUNT)
        .map_err(|e| format!("Gagal mengakses OS keyring: {e}"))
}

pub fn store_api_key_internal(key: &str) -> Result<(), String> {
    let trimmed = key.trim();
    let ent = entry()?;
    if trimmed.is_empty() {
        let _ = ent.delete_credential();
        return Ok(());
    }
    ent.set_password(trimmed)
        .map_err(|e| format!("Gagal menyimpan API key ke OS keyring: {e}"))
}

pub fn get_api_key_internal() -> Option<String> {
    let ent = entry().ok()?;
    match ent.get_password() {
        Ok(pw) if !pw.trim().is_empty() => Some(pw),
        _ => None,
    }
}

#[tauri::command]
pub fn secrets_set_api_key(api_key: String) -> Result<bool, String> {
    store_api_key_internal(&api_key)?;
    Ok(!api_key.trim().is_empty())
}

#[tauri::command]
pub fn secrets_has_api_key() -> Result<bool, String> {
    Ok(get_api_key_internal().is_some())
}

#[tauri::command]
pub fn secrets_clear_api_key() -> Result<(), String> {
    let ent = entry()?;
    match ent.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Gagal menghapus API key dari OS keyring: {e}")),
    }
}
