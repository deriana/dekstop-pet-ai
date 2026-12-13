use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::crypto;

pub struct DatabaseState {
    pub db_path: PathBuf,
    pub conn: Mutex<Connection>,
    pub cipher_key: [u8; 32],
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredCustomModel {
    pub id: String,
    pub name: String,
    pub subtitle: String,
    pub model_url: String,
    pub format: String,
    pub source: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredChatMessage {
    pub id: String,
    pub model_id: String,
    #[serde(default)]
    pub template_id: String,
    pub sender: String,
    pub text: String,
    pub created_at: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseSnapshot {
    pub has_saved_state: bool,
    pub state_json: Option<Value>,
    pub custom_models: Vec<StoredCustomModel>,
    pub chat_messages: Vec<StoredChatMessage>,
    pub db_path: String,
    pub db_size_bytes: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveStateInput {
    pub state_json: Value,
    pub custom_models: Vec<StoredCustomModel>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct JsonBackupEnvelope {
    schema_version: u32,
    exported_at: i64,
    state_json: Option<Value>,
    custom_models: Vec<StoredCustomModel>,
    chat_messages: Vec<StoredChatMessage>,
}

fn now_epoch_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn init_schema(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        ",
    )
    .map_err(|e| format!("Gagal mengatur PRAGMA SQLite: {e}"))?;

    let user_version: i64 = conn
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .unwrap_or(0);

    if user_version < 1 {
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS schema_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS custom_models (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                subtitle TEXT NOT NULL,
                model_url TEXT NOT NULL,
                format TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'custom',
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS chat_messages (
                id TEXT PRIMARY KEY,
                model_id TEXT NOT NULL,
                template_id TEXT NOT NULL DEFAULT '',
                sender TEXT NOT NULL,
                text TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_chat_messages_created
                ON chat_messages(created_at);

            CREATE TABLE IF NOT EXISTS notes (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_notes_updated
                ON notes(updated_at DESC);
            ",
        )
        .map_err(|e| format!("Gagal menginisialisasi skema SQLite v1: {e}"))?;

        let _ = conn.execute(
            "ALTER TABLE chat_messages ADD COLUMN template_id TEXT NOT NULL DEFAULT ''",
            [],
        );

        conn.execute_batch("PRAGMA user_version = 1;")
            .map_err(|e| format!("Gagal menulis user_version = 1: {e}"))?;
    }

    if user_version < 2 {
        conn.execute_batch(
            "
            CREATE INDEX IF NOT EXISTS idx_chat_messages_template_created
                ON chat_messages(template_id, created_at);
            PRAGMA user_version = 2;
            ",
        )
        .map_err(|e| format!("Gagal migrasi skema SQLite v2: {e}"))?;
    }

    if user_version < 3 {
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS memory_facts (
                id TEXT PRIMARY KEY,
                template_id TEXT NOT NULL DEFAULT '',
                fact TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'general',
                created_at INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_memory_facts_template
                ON memory_facts(template_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS conversation_summaries (
                template_id TEXT PRIMARY KEY,
                summary TEXT NOT NULL,
                message_count INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL
            );

            PRAGMA user_version = 3;
            ",
        )
        .map_err(|e| format!("Gagal migrasi skema SQLite v3: {e}"))?;
    }

    conn.execute(
        "INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('schema_version', '3')",
        [],
    )
    .map_err(|e| format!("Gagal menulis schema_meta: {e}"))?;

    Ok(())
}

pub fn init_database(app: &AppHandle) -> Result<DatabaseState, String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Gagal mendapatkan direktori AppData: {e}"))?;
    fs::create_dir_all(&app_dir)
        .map_err(|e| format!("Gagal membuat direktori AppData: {e}"))?;

    let db_path = app_dir.join("ruriru.db");
    let conn = Connection::open(&db_path)
        .map_err(|e| format!("Gagal membuka database SQLite ({}): {e}", db_path.display()))?;
    init_schema(&conn)?;
    let cipher_key = crypto::derive_cipher_key(&app_dir);

    Ok(DatabaseState {
        db_path,
        conn: Mutex::new(conn),
        cipher_key,
    })
}

fn transform_api_key_in_state(
    state: &mut Value,
    cipher_key: &[u8; 32],
    encrypt: bool,
) -> Result<(), String> {
    let Some(settings) = state.get_mut("settings").and_then(|s| s.as_object_mut()) else {
        return Ok(());
    };
    let Some(api_key_val) = settings.get_mut("apiKey") else {
        return Ok(());
    };
    let Some(raw) = api_key_val.as_str() else {
        return Ok(());
    };
    let next = if encrypt {
        crypto::encrypt_secret(cipher_key, raw)?
    } else {
        crypto::decrypt_secret(cipher_key, raw)
    };
    *api_key_val = Value::String(next);
    Ok(())
}

fn read_snapshot_locked(
    conn: &Connection,
    db_path: &Path,
    decrypt_key: Option<&[u8; 32]>,
    chat_limit: Option<usize>,
) -> Result<DatabaseSnapshot, String> {
    let state_raw: Option<String> = conn
        .query_row(
            "SELECT value_json FROM app_settings WHERE key = 'app_state'",
            [],
            |row| row.get(0),
        )
        .ok();

    let mut state_json = state_raw
        .as_deref()
        .and_then(|s| serde_json::from_str::<Value>(s).ok());
    if let (Some(ref mut val), Some(key)) = (&mut state_json, decrypt_key) {
        let _ = transform_api_key_in_state(val, key, false);
        // Migrate any legacy DB-stored apiKey into OS keyring and keep it out of frontend snapshots
        if let Some(api_key_val) = val.pointer_mut("/settings/apiKey") {
            if let Some(raw_key) = api_key_val.as_str() {
                if !raw_key.trim().is_empty() && crate::secrets::get_api_key_internal().is_none() {
                    let _ = crate::secrets::store_api_key_internal(raw_key);
                }
            }
            *api_key_val = Value::String(String::new());
        }
    }
    let has_saved_state = state_json.is_some();

    let mut models_stmt = conn
        .prepare(
            "SELECT id, name, subtitle, model_url, format, source
             FROM custom_models ORDER BY created_at ASC",
        )
        .map_err(|e| format!("Query custom_models gagal: {e}"))?;

    let custom_models = models_stmt
        .query_map([], |row| {
            Ok(StoredCustomModel {
                id: row.get(0)?,
                name: row.get(1)?,
                subtitle: row.get(2)?,
                model_url: row.get(3)?,
                format: row.get(4)?,
                source: row.get(5)?,
            })
        })
        .map_err(|e| format!("Membaca custom_models gagal: {e}"))?
        .filter_map(Result::ok)
        .collect::<Vec<_>>();

    let map_chat_row = |row: &rusqlite::Row<'_>| {
        Ok(StoredChatMessage {
            id: row.get(0)?,
            model_id: row.get(1)?,
            template_id: row.get(2)?,
            sender: row.get(3)?,
            text: row.get(4)?,
            created_at: row.get(5)?,
        })
    };

    let chat_messages = if let Some(limit) = chat_limit {
        let mut chat_stmt = conn
            .prepare(
                "SELECT id, model_id, template_id, sender, text, created_at
                 FROM (
                     SELECT id, model_id, template_id, sender, text, created_at
                     FROM chat_messages
                     ORDER BY created_at DESC
                     LIMIT ?1
                 )
                 ORDER BY created_at ASC",
            )
            .map_err(|e| format!("Query chat_messages gagal: {e}"))?;

        let rows = chat_stmt
            .query_map([limit as i64], map_chat_row)
            .map_err(|e| format!("Membaca chat_messages gagal: {e}"))?
            .filter_map(Result::ok)
            .collect::<Vec<_>>();
        rows
    } else {
        let mut chat_stmt = conn
            .prepare(
                "SELECT id, model_id, template_id, sender, text, created_at
                 FROM chat_messages ORDER BY created_at ASC",
            )
            .map_err(|e| format!("Query chat_messages gagal: {e}"))?;

        let rows = chat_stmt
            .query_map([], map_chat_row)
            .map_err(|e| format!("Membaca chat_messages gagal: {e}"))?
            .filter_map(Result::ok)
            .collect::<Vec<_>>();
        rows
    };

    let db_size_bytes = fs::metadata(db_path).map(|m| m.len()).unwrap_or(0);

    Ok(DatabaseSnapshot {
        has_saved_state,
        state_json,
        custom_models,
        chat_messages,
        db_path: db_path.to_string_lossy().to_string(),
        db_size_bytes,
    })
}

#[tauri::command]
pub fn db_load_state(db: State<'_, DatabaseState>) -> Result<DatabaseSnapshot, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    read_snapshot_locked(&conn, &db.db_path, Some(&db.cipher_key), Some(200))
}

#[tauri::command]
pub fn db_save_state(
    app: AppHandle,
    db: State<'_, DatabaseState>,
    payload: SaveStateInput,
) -> Result<(), String> {
    let mut state_to_store = payload.state_json;
    if let Some(api_key_val) = state_to_store.pointer_mut("/settings/apiKey") {
        if let Some(raw_key) = api_key_val.as_str() {
            if !raw_key.trim().is_empty() {
                let _ = crate::secrets::store_api_key_internal(raw_key);
            }
        }
        *api_key_val = Value::String(String::new());
    }
    transform_api_key_in_state(&mut state_to_store, &db.cipher_key, true)?;

    let mut conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    let tx = conn
        .transaction()
        .map_err(|e| format!("Gagal memulai transaksi SQLite: {e}"))?;

    let serialized = serde_json::to_string(&state_to_store)
        .map_err(|e| format!("Gagal serialisasi state JSON: {e}"))?;
    let ts = now_epoch_ms();

    tx.execute(
        "INSERT OR REPLACE INTO app_settings (key, value_json, updated_at)
         VALUES ('app_state', ?1, ?2)",
        params![serialized, ts],
    )
    .map_err(|e| format!("Gagal menyimpan app_settings: {e}"))?;

    tx.execute("DELETE FROM custom_models", [])
        .map_err(|e| format!("Gagal menyinkronkan custom_models: {e}"))?;

    for (idx, model) in payload.custom_models.iter().enumerate() {
        tx.execute(
            "INSERT OR REPLACE INTO custom_models
             (id, name, subtitle, model_url, format, source, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                model.id,
                model.name,
                model.subtitle,
                model.model_url,
                model.format,
                model.source,
                ts + idx as i64
            ],
        )
        .map_err(|e| format!("Gagal menyimpan custom model {}: {e}", model.id))?;
    }

    tx.commit()
        .map_err(|e| format!("Gagal commit transaksi SQLite: {e}"))?;

    if let Ok(snapshot) = read_snapshot_locked(&conn, &db.db_path, Some(&db.cipher_key), Some(200)) {
        let _ = app.emit("state-changed", &snapshot);
    }
    Ok(())
}

fn merge_json_object(target: &mut Value, patch: &Value) {
    if let (Some(t_map), Some(p_map)) = (target.as_object_mut(), patch.as_object()) {
        for (k, v) in p_map {
            if v.is_object() {
                if let Some(existing) = t_map.get_mut(k) {
                    if existing.is_object() {
                        merge_json_object(existing, v);
                        continue;
                    }
                }
            }
            t_map.insert(k.clone(), v.clone());
        }
    }
}

#[tauri::command]
pub fn db_patch_settings(
    app: AppHandle,
    db: State<'_, DatabaseState>,
    patch: Value,
) -> Result<DatabaseSnapshot, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;

    let existing_raw: Option<String> = conn
        .query_row(
            "SELECT value_json FROM app_settings WHERE key = 'app_state'",
            [],
            |row| row.get(0),
        )
        .ok();

    let mut current_state = existing_raw
        .as_deref()
        .and_then(|s| serde_json::from_str::<Value>(s).ok())
        .unwrap_or_else(|| serde_json::json!({}));

    if let Some(api_key) = patch.pointer("/settings/apiKey").and_then(Value::as_str) {
        if !api_key.trim().is_empty() {
            crate::secrets::store_api_key_internal(api_key)?;
        }
    }

    let mut clean_patch = patch;
    if let Some(api_key_val) = clean_patch.pointer_mut("/settings/apiKey") {
        *api_key_val = Value::String(String::new());
    }

    merge_json_object(&mut current_state, &clean_patch);
    let serialized = serde_json::to_string(&current_state)
        .map_err(|e| format!("Gagal serialisasi state patch: {e}"))?;
    let ts = now_epoch_ms();

    conn.execute(
        "INSERT OR REPLACE INTO app_settings (key, value_json, updated_at)
         VALUES ('app_state', ?1, ?2)",
        params![serialized, ts],
    )
    .map_err(|e| format!("Gagal menyimpan patch app_settings: {e}"))?;

    let snapshot = read_snapshot_locked(&conn, &db.db_path, Some(&db.cipher_key), Some(200))?;
    let _ = app.emit("state-changed", &snapshot);
    Ok(snapshot)
}

#[tauri::command]
pub fn db_append_chat_message(
    db: State<'_, DatabaseState>,
    id: String,
    model_id: String,
    template_id: Option<String>,
    sender: String,
    text: String,
) -> Result<StoredChatMessage, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    let created_at = now_epoch_ms();
    let clean_tpl = template_id.unwrap_or_default().trim().to_string();
    conn.execute(
        "INSERT OR REPLACE INTO chat_messages (id, model_id, template_id, sender, text, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![id, model_id, clean_tpl, sender, text, created_at],
    )
    .map_err(|e| format!("Gagal menyimpan pesan chat: {e}"))?;

    Ok(StoredChatMessage {
        id,
        model_id,
        template_id: clean_tpl,
        sender,
        text,
        created_at,
    })
}

#[tauri::command]
pub fn db_load_character_history(
    db: State<'_, DatabaseState>,
    template_id: String,
    limit: Option<usize>,
) -> Result<Vec<StoredChatMessage>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    let max_rows = limit.unwrap_or(24).clamp(1, 200) as i64;
    let mut stmt = conn
        .prepare(
            "SELECT id, model_id, template_id, sender, text, created_at
             FROM (
                 SELECT id, model_id, template_id, sender, text, created_at
                 FROM chat_messages
                 WHERE template_id = ?1
                 ORDER BY created_at DESC
                 LIMIT ?2
             )
             ORDER BY created_at ASC",
        )
        .map_err(|e| format!("Query db_load_character_history gagal: {e}"))?;

    let rows = stmt
        .query_map(params![template_id.trim(), max_rows], |row| {
            Ok(StoredChatMessage {
                id: row.get(0)?,
                model_id: row.get(1)?,
                template_id: row.get(2)?,
                sender: row.get(3)?,
                text: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .map_err(|e| format!("Membaca character history gagal: {e}"))?
        .filter_map(Result::ok)
        .collect::<Vec<_>>();
    Ok(rows)
}

#[tauri::command]
pub fn db_clear_chat_messages(db: State<'_, DatabaseState>) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute("DELETE FROM chat_messages", [])
        .map_err(|e| format!("Gagal menghapus riwayat chat: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn db_clear_chat_messages_for_template(
    db: State<'_, DatabaseState>,
    template_id: String,
) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute(
        "DELETE FROM chat_messages WHERE template_id = ?1",
        [template_id.trim()],
    )
    .map_err(|e| format!("Gagal menghapus riwayat chat profile: {e}"))?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteEntry {
    pub id: String,
    pub title: String,
    pub content: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[tauri::command]
pub fn db_notes_list(db: State<'_, DatabaseState>) -> Result<Vec<NoteEntry>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, title, content, created_at, updated_at
             FROM notes
             ORDER BY updated_at DESC
             LIMIT 100",
        )
        .map_err(|e| format!("Gagal membaca daftar catatan: {e}"))?;
    let rows = stmt
        .query_map([], |row| {
            Ok(NoteEntry {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                created_at: row.get(3)?,
                updated_at: row.get(4)?,
            })
        })
        .map_err(|e| format!("Gagal memetakan catatan: {e}"))?;
    Ok(rows.filter_map(Result::ok).collect())
}

#[tauri::command]
pub fn db_notes_add(
    db: State<'_, DatabaseState>,
    title: String,
    content: String,
) -> Result<NoteEntry, String> {
    let clean_title = title.trim().chars().take(120).collect::<String>();
    let clean_content = content.trim().chars().take(4000).collect::<String>();
    if clean_title.is_empty() && clean_content.is_empty() {
        return Err("Catatan tidak boleh kosong".to_string());
    }
    let now = now_epoch_ms();
    let id = format!("note_{now}");
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute(
        "INSERT INTO notes (id, title, content, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![id, clean_title, clean_content, now, now],
    )
    .map_err(|e| format!("Gagal menyimpan catatan: {e}"))?;

    Ok(NoteEntry {
        id,
        title: clean_title,
        content: clean_content,
        created_at: now,
        updated_at: now,
    })
}

#[tauri::command]
pub fn db_notes_delete(db: State<'_, DatabaseState>, id: String) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute("DELETE FROM notes WHERE id = ?1", [id.trim()])
        .map_err(|e| format!("Gagal menghapus catatan: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn db_reset_settings(db: State<'_, DatabaseState>) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute("DELETE FROM app_settings", [])
        .map_err(|e| format!("Gagal mereset app_settings: {e}"))?;
    Ok(())
}

/// Exports a full backup of all settings, AI config, custom model metadata, and chat logs
/// as either a portable SQLite `.db` file or human-readable `.json` file.
#[tauri::command]
pub async fn db_backup_export(app: AppHandle) -> Result<Option<String>, String> {
    let picked = tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Simpan Backup Database Ruriru")
            .set_file_name("ruriru-backup.db")
            .add_filter("SQLite Database Backup", &["db"])
            .add_filter("Portable JSON Backup", &["json"])
            .save_file()
    })
    .await
    .map_err(|e| format!("Task backup terhenti: {e}"))?;

    let Some(save_path) = picked else {
        return Ok(None);
    };

    let is_json = save_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("json"))
        .unwrap_or(false);

    let db = app.state::<DatabaseState>();
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;

    if is_json {
        let snap = read_snapshot_locked(&conn, &db.db_path, None, None)?;
        let envelope = JsonBackupEnvelope {
            schema_version: 2,
            exported_at: now_epoch_ms(),
            state_json: snap.state_json,
            custom_models: snap.custom_models,
            chat_messages: snap.chat_messages,
        };
        let pretty = serde_json::to_string_pretty(&envelope)
            .map_err(|e| format!("Gagal menyusun JSON backup: {e}"))?;
        fs::write(&save_path, pretty)
            .map_err(|e| format!("Gagal menulis file backup JSON: {e}"))?;
    } else {
        if save_path.exists() {
            let _ = fs::remove_file(&save_path);
        }
        let target_str = save_path
            .to_str()
            .ok_or_else(|| "Path tujuan backup bukan UTF-8 valid".to_string())?;
        conn.execute("VACUUM INTO ?1", params![target_str])
            .map_err(|e| format!("Gagal mengekspor SQLite backup (VACUUM INTO): {e}"))?;
    }

    Ok(Some(save_path.to_string_lossy().to_string()))
}

/// Imports and restores a `.db` (SQLite) or `.json` backup into the active database
/// and notifies all open windows to reload their state live.
#[tauri::command]
pub async fn db_backup_import(app: AppHandle) -> Result<Option<DatabaseSnapshot>, String> {
    let picked = tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Pilih File Backup Ruriru (.db atau .json)")
            .add_filter("Ruriru Backup (.db, .json)", &["db", "json"])
            .pick_file()
    })
    .await
    .map_err(|e| format!("Task dialog import terhenti: {e}"))?;

    let Some(import_path) = picked else {
        return Ok(None);
    };

    let is_json = import_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("json"))
        .unwrap_or(false);

    let db = app.state::<DatabaseState>();
    let snapshot = if is_json {
        let raw = fs::read_to_string(&import_path)
            .map_err(|e| format!("Gagal membaca file backup JSON: {e}"))?;
        let parsed: JsonBackupEnvelope = serde_json::from_str(&raw)
            .map_err(|e| format!("Format file backup JSON tidak valid: {e}"))?;

        let mut conn = db
            .conn
            .lock()
            .map_err(|_| "Database lock terganggu".to_string())?;
        let tx = conn
            .transaction()
            .map_err(|e| format!("Gagal memulai transaksi restore: {e}"))?;

        let ts = now_epoch_ms();
        tx.execute("DELETE FROM app_settings", [])
            .map_err(|e| format!("Gagal membersihkan app_settings: {e}"))?;
        if let Some(mut state_val) = parsed.state_json.clone() {
            transform_api_key_in_state(&mut state_val, &db.cipher_key, true)?;
            let serialized = serde_json::to_string(&state_val)
                .map_err(|e| format!("Gagal serialisasi state: {e}"))?;
            tx.execute(
                "INSERT INTO app_settings (key, value_json, updated_at)
                 VALUES ('app_state', ?1, ?2)",
                params![serialized, ts],
            )
            .map_err(|e| format!("Gagal memulihkan app_settings: {e}"))?;
        }

        tx.execute("DELETE FROM custom_models", [])
            .map_err(|e| format!("Gagal membersihkan custom_models: {e}"))?;
        for (idx, m) in parsed.custom_models.iter().enumerate() {
            tx.execute(
                "INSERT OR REPLACE INTO custom_models
                 (id, name, subtitle, model_url, format, source, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![
                    m.id,
                    m.name,
                    m.subtitle,
                    m.model_url,
                    m.format,
                    m.source,
                    ts + idx as i64
                ],
            )
            .map_err(|e| format!("Gagal memulihkan custom_models: {e}"))?;
        }

        tx.execute("DELETE FROM chat_messages", [])
            .map_err(|e| format!("Gagal membersihkan chat_messages: {e}"))?;
        for msg in &parsed.chat_messages {
            tx.execute(
                "INSERT OR REPLACE INTO chat_messages (id, model_id, template_id, sender, text, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![msg.id, msg.model_id, msg.template_id, msg.sender, msg.text, msg.created_at],
            )
            .map_err(|e| format!("Gagal memulihkan chat_messages: {e}"))?;
        }

        tx.commit()
            .map_err(|e| format!("Gagal commit restore JSON: {e}"))?;

        read_snapshot_locked(&conn, &db.db_path, Some(&db.cipher_key), Some(200))?
    } else {
        // Validate & stage imported SQLite file into a temp file before atomic swap
        let staged_path = db.db_path.with_extension("db.restore.tmp");
        fs::copy(&import_path, &staged_path)
            .map_err(|e| format!("Gagal menyalin file backup ke staging: {e}"))?;

        {
            let probe = Connection::open(&staged_path).map_err(|e| {
                let _ = fs::remove_file(&staged_path);
                format!("File bukan database SQLite valid: {e}")
            })?;
            let integrity: String = probe
                .query_row("PRAGMA integrity_check", [], |r| r.get(0))
                .unwrap_or_default();
            if integrity.to_lowercase() != "ok" {
                let _ = fs::remove_file(&staged_path);
                return Err(format!("Integritas SQLite gagal: {integrity}"));
            }
            let has_table: i64 = probe
                .query_row(
                    "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='app_settings'",
                    [],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            if has_table == 0 {
                let _ = fs::remove_file(&staged_path);
                return Err(
                    "File SQLite ini tidak memiliki tabel Ruriru (app_settings).".to_string(),
                );
            }
        }

        let mut conn_guard = db
            .conn
            .lock()
            .map_err(|_| "Database lock terganggu".to_string())?;
        // Flush and swap active connection cleanly
        let _ = conn_guard.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
        let temp_mem = Connection::open_in_memory()
            .map_err(|e| format!("Gagal menyiapkan koneksi sementara: {e}"))?;
        let old_conn = std::mem::replace(&mut *conn_guard, temp_mem);
        drop(old_conn);

        // Remove stale WAL/SHM sidecar files before atomic rename
        let wal_path = db.db_path.with_extension("db-wal");
        let shm_path = db.db_path.with_extension("db-shm");
        let _ = fs::remove_file(&wal_path);
        let _ = fs::remove_file(&shm_path);

        fs::rename(&staged_path, &db.db_path)
            .map_err(|e| format!("Gagal mengganti file database aktif secara atomik: {e}"))?;

        let reopened = Connection::open(&db.db_path)
            .map_err(|e| format!("Gagal membuka ulang database hasil restore: {e}"))?;
        init_schema(&reopened)?;
        *conn_guard = reopened;

        read_snapshot_locked(&conn_guard, &db.db_path, Some(&db.cipher_key), Some(200))?
    };

    let _ = app.emit("db-state-restored", &snapshot);
    let _ = app.emit("state-changed", &snapshot);
    Ok(Some(snapshot))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn loads_200_newest_messages_in_asc_order_and_exports_all() {
        let conn = Connection::open_in_memory().expect("in-memory sqlite");
        init_schema(&conn).expect("init_schema");

        for i in 1..=205 {
            conn.execute(
                "INSERT INTO chat_messages (id, model_id, template_id, sender, text, created_at)
                 VALUES (?1, 'witch', 'tpl1', 'user', ?2, ?3)",
                params![format!("u-{i}"), format!("msg-{i}"), i as i64 * 1000],
            )
            .expect("insert");
        }

        let dummy_path = PathBuf::from("in-memory.db");
        let loaded = read_snapshot_locked(&conn, &dummy_path, None, Some(200)).expect("load");
        assert_eq!(loaded.chat_messages.len(), 200);
        assert_eq!(loaded.chat_messages.first().unwrap().id, "u-6");
        assert_eq!(loaded.chat_messages.last().unwrap().id, "u-205");

        let exported = read_snapshot_locked(&conn, &dummy_path, None, None).expect("export");
        assert_eq!(exported.chat_messages.len(), 205);
    }
}
