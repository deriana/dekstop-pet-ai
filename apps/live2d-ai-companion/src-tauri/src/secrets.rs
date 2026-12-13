use keyring::Entry;
use serde::Serialize;

const SERVICE_NAME: &str = "ruriru-companion";
const API_KEY_ACCOUNT: &str = "ai-api-key";
const CLOUD_PROVIDERS: &[&str] = &["gemini", "openai_compatible", "openrouter", "anthropic"];

fn entry() -> Result<Entry, String> {
    Entry::new(SERVICE_NAME, API_KEY_ACCOUNT)
        .map_err(|e| format!("Gagal mengakses OS keyring: {e}"))
}

fn normalize_provider_key(provider: &str) -> &'static str {
    let lower = provider.trim().to_ascii_lowercase();
    if lower.contains("gemini") {
        "gemini"
    } else if lower.contains("anthropic") || lower.contains("claude") {
        "anthropic"
    } else if lower.contains("openrouter") {
        "openrouter"
    } else {
        "openai_compatible"
    }
}

fn provider_entry(provider: &str) -> Result<Entry, String> {
    let account = format!("ai-api-key-{}", normalize_provider_key(provider));
    Entry::new(SERVICE_NAME, &account).map_err(|e| format!("Gagal mengakses OS keyring: {e}"))
}

fn mask_api_key(key: &str) -> String {
    let trimmed = key.trim();
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 8 {
        return "••••••••".to_string();
    }
    let prefix: String = chars[..4].iter().collect();
    let suffix: String = chars[chars.len() - 4..].iter().collect();
    format!("{prefix}••••{suffix}")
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

pub fn store_provider_api_key_internal(provider: &str, key: &str) -> Result<(), String> {
    let trimmed = key.trim();
    let ent = provider_entry(provider)?;
    if trimmed.is_empty() {
        let _ = ent.delete_credential();
        return Ok(());
    }
    ent.set_password(trimmed)
        .map_err(|e| format!("Gagal menyimpan API key ke OS keyring: {e}"))
}

pub fn get_provider_api_key_internal(provider: &str) -> Option<String> {
    if let Ok(ent) = provider_entry(provider) {
        if let Ok(pw) = ent.get_password() {
            if !pw.trim().is_empty() {
                return Some(pw);
            }
        }
    }
    get_api_key_internal()
}

fn get_exact_provider_api_key(provider: &str) -> Option<String> {
    let ent = provider_entry(provider).ok()?;
    match ent.get_password() {
        Ok(pw) if !pw.trim().is_empty() => Some(pw),
        _ => None,
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderKeyStatus {
    pub provider: String,
    pub has_key: bool,
    pub masked_preview: String,
    pub is_legacy_fallback: bool,
}

#[tauri::command]
pub fn secrets_set_api_key(api_key: String) -> Result<bool, String> {
    store_api_key_internal(&api_key)?;
    Ok(!api_key.trim().is_empty())
}

#[tauri::command]
pub fn secrets_has_api_key() -> Result<bool, String> {
    if get_api_key_internal().is_some() {
        return Ok(true);
    }
    Ok(CLOUD_PROVIDERS
        .iter()
        .any(|p| get_exact_provider_api_key(p).is_some()))
}

#[tauri::command]
pub fn secrets_clear_api_key() -> Result<(), String> {
    let ent = entry()?;
    match ent.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Gagal menghapus API key dari OS keyring: {e}")),
    }
}

#[tauri::command]
pub fn secrets_set_provider_api_key(provider: String, api_key: String) -> Result<bool, String> {
    store_provider_api_key_internal(&provider, &api_key)?;
    Ok(!api_key.trim().is_empty())
}

#[tauri::command]
pub fn secrets_clear_provider_api_key(provider: String) -> Result<(), String> {
    let ent = provider_entry(&provider)?;
    match ent.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Gagal menghapus API key dari OS keyring: {e}")),
    }
}

#[tauri::command]
pub fn secrets_list_api_key_statuses() -> Result<Vec<ProviderKeyStatus>, String> {
    let legacy = get_api_key_internal();
    let list = CLOUD_PROVIDERS
        .iter()
        .map(|&prov| {
            if let Some(exact) = get_exact_provider_api_key(prov) {
                ProviderKeyStatus {
                    provider: prov.to_string(),
                    has_key: true,
                    masked_preview: mask_api_key(&exact),
                    is_legacy_fallback: false,
                }
            } else if let Some(ref leg) = legacy {
                ProviderKeyStatus {
                    provider: prov.to_string(),
                    has_key: true,
                    masked_preview: mask_api_key(leg),
                    is_legacy_fallback: true,
                }
            } else {
                ProviderKeyStatus {
                    provider: prov.to_string(),
                    has_key: false,
                    masked_preview: String::new(),
                    is_legacy_fallback: false,
                }
            }
        })
        .collect();
    Ok(list)
}

#[cfg(test)]
mod tests {
    use keyring::Entry;

    #[test]
    fn os_keyring_round_trip() {
        let writer = Entry::new("ruriru-companion-test", "test-api-key").expect("entry");
        writer.set_password("sk-test-roundtrip-12345").expect("set_password");

        let reader = Entry::new("ruriru-companion-test", "test-api-key").expect("entry");
        let got = reader.get_password().expect("get_password");
        assert_eq!(got, "sk-test-roundtrip-12345");

        let _ = reader.delete_credential();
    }
}
