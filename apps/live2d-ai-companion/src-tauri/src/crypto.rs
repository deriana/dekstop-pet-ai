use std::{fs, path::Path};

use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use rand::RngCore;
use sha2::{Digest, Sha256};

const ENC_PREFIX: &str = "enc:v1:";
const KEY_STRETCH_ROUNDS: u32 = 10_000;

fn load_env_files() {
    let _ = dotenvy::dotenv();
    if let Ok(cwd) = std::env::current_dir() {
        let parent_env = cwd.join("../.env");
        if parent_env.is_file() {
            let _ = dotenvy::from_path(parent_env);
        }
    }
}

fn read_or_create_csprng_file(path: &Path) -> String {
    if let Ok(existing) = fs::read_to_string(path) {
        let trimmed = existing.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }

    let mut bytes = [0u8; 32];
    rand::rngs::OsRng.fill_bytes(&mut bytes);
    let generated = B64.encode(bytes);
    let _ = fs::write(path, &generated);
    generated
}

/// Derives a 256-bit AES key by combining:
/// 1. `RURIRU_SECRET_SALT` from `.env` (or CSPRNG `<AppData>/.ruriru_salt`), and
/// 2. a per-installation 256-bit CSPRNG secret (`<AppData>/.ruriru_key`) + optional `RURIRU_SECRET_KEY`.
/// Neither the user nor the developer ever sees or hardcodes the resulting key.
pub fn derive_cipher_key(app_dir: &Path) -> [u8; 32] {
    load_env_files();

    let env_salt = std::env::var("RURIRU_SECRET_SALT")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| read_or_create_csprng_file(&app_dir.join(".ruriru_salt")));

    let machine_secret = read_or_create_csprng_file(&app_dir.join(".ruriru_key"));
    let env_key = std::env::var("RURIRU_SECRET_KEY")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_default();

    let mut digest = [0u8; 32];
    let mut hasher = Sha256::new();
    hasher.update(machine_secret.as_bytes());
    hasher.update(b":");
    hasher.update(env_key.as_bytes());
    hasher.update(b":");
    hasher.update(env_salt.as_bytes());
    digest.copy_from_slice(&hasher.finalize());

    for round in 0..KEY_STRETCH_ROUNDS {
        let mut h = Sha256::new();
        h.update(digest);
        h.update(env_salt.as_bytes());
        h.update(round.to_le_bytes());
        digest.copy_from_slice(&h.finalize());
    }

    digest
}

pub fn encrypt_secret(key: &[u8; 32], plaintext: &str) -> Result<String, String> {
    if plaintext.is_empty() {
        return Ok(String::new());
    }
    if plaintext.starts_with(ENC_PREFIX) {
        return Ok(plaintext.to_string());
    }

    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| format!("Gagal menginisialisasi cipher AES-256-GCM: {e}"))?;

    let mut nonce_bytes = [0u8; 12];
    rand::rngs::OsRng.fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_bytes())
        .map_err(|e| format!("Gagal mengenkripsi API key: {e}"))?;

    Ok(format!(
        "{ENC_PREFIX}{}:{}",
        B64.encode(nonce_bytes),
        B64.encode(ciphertext)
    ))
}

pub fn decrypt_secret(key: &[u8; 32], stored: &str) -> String {
    if stored.is_empty() {
        return String::new();
    }
    if !stored.starts_with(ENC_PREFIX) {
        // Legacy plaintext key; will be encrypted on next save
        return stored.to_string();
    }

    let rest = &stored[ENC_PREFIX.len()..];
    let Some((nonce_b64, cipher_b64)) = rest.split_once(':') else {
        return String::new();
    };

    let Ok(nonce_bytes) = B64.decode(nonce_b64) else {
        return String::new();
    };
    let Ok(cipher_bytes) = B64.decode(cipher_b64) else {
        return String::new();
    };
    if nonce_bytes.len() != 12 {
        return String::new();
    }

    let Ok(cipher) = Aes256Gcm::new_from_slice(key) else {
        return String::new();
    };
    let nonce = Nonce::from_slice(&nonce_bytes);

    match cipher.decrypt(nonce, cipher_bytes.as_ref()) {
        Ok(plain) => String::from_utf8(plain).unwrap_or_default(),
        Err(_) => String::new(),
    }
}
