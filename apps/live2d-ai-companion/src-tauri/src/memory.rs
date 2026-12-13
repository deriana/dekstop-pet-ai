use rusqlite::params;
use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::State;

use crate::db::DatabaseState;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryFact {
    pub id: String,
    pub template_id: String,
    pub fact: String,
    pub category: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationSummary {
    pub template_id: String,
    pub summary: String,
    pub message_count: i64,
    pub updated_at: i64,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Extracts concise, high-signal user facts from a single turn without blocking
/// or calling an external LLM.
pub fn extract_candidate_facts(user_text: &str) -> Vec<(String, &'static str)> {
    let clean = user_text.trim();
    if clean.is_empty() {
        return Vec::new();
    }

    let mut out: Vec<(String, &'static str)> = Vec::new();
    let lower = clean.to_lowercase();

    let name_prefixes = [
        "nama saya ",
        "namaku ",
        "panggil aku ",
        "panggil saya ",
        "my name is ",
        "call me ",
    ];
    for prefix in name_prefixes {
        if let Some(idx) = lower.find(prefix) {
            let rest = clean[idx + prefix.len()..].trim();
            let val: String = rest
                .split(&['.', ',', '!', '?', '\n'][..])
                .next()
                .unwrap_or("")
                .trim()
                .chars()
                .take(40)
                .collect();
            if !val.is_empty() {
                out.push((format!("Nama user: {val}"), "identity"));
                break;
            }
        }
    }

    let pref_prefixes = [
        "aku suka ",
        "saya suka ",
        "hobi aku ",
        "hobiku ",
        "favoritku ",
        "i like ",
        "i love ",
    ];
    for prefix in pref_prefixes {
        if let Some(idx) = lower.find(prefix) {
            let rest = clean[idx + prefix.len()..].trim();
            let val: String = rest
                .split(&['.', '!', '?', '\n'][..])
                .next()
                .unwrap_or("")
                .trim()
                .chars()
                .take(64)
                .collect();
            if val.len() >= 2 {
                out.push((format!("User suka: {val}"), "preference"));
                break;
            }
        }
    }

    let role_prefixes = [
        "aku kerja ",
        "saya bekerja ",
        "aku kuliah ",
        "saya mahasiswa ",
        "i work as ",
        "i am a ",
    ];
    for prefix in role_prefixes {
        if let Some(idx) = lower.find(prefix) {
            let rest = clean[idx + prefix.len()..].trim();
            let val: String = rest
                .split(&['.', '!', '?', '\n'][..])
                .next()
                .unwrap_or("")
                .trim()
                .chars()
                .take(64)
                .collect();
            if val.len() >= 2 {
                out.push((format!("Latar belakang user: {val}"), "profile"));
                break;
            }
        }
    }

    out
}

pub fn merge_rolling_summary(
    existing: &str,
    user_text: &str,
    assistant_text: &str,
) -> String {
    let u_snip: String = user_text.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(90).collect();
    let a_snip: String = assistant_text.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(110).collect();
    let entry = format!("User: {u_snip} -> Pet: {a_snip}");

    let mut lines: Vec<&str> = existing
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect();
    lines.push(&entry);

    // Keep last 5 distilled turns within ~600 chars
    let start = lines.len().saturating_sub(5);
    let mut joined = lines[start..].join("\n");
    if joined.chars().count() > 600 {
        joined = joined
            .chars()
            .rev()
            .take(600)
            .collect::<String>()
            .chars()
            .rev()
            .collect();
    }
    joined
}

#[tauri::command]
pub fn memory_list_facts(
    db: State<'_, DatabaseState>,
    template_id: String,
) -> Result<Vec<MemoryFact>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, template_id, fact, category, created_at
             FROM memory_facts
             WHERE template_id = ?1
             ORDER BY created_at DESC
             LIMIT 100",
        )
        .map_err(|e| format!("Query memory_facts gagal: {e}"))?;

    let rows = stmt
        .query_map([template_id.trim()], |row| {
            Ok(MemoryFact {
                id: row.get(0)?,
                template_id: row.get(1)?,
                fact: row.get(2)?,
                category: row.get(3)?,
                created_at: row.get(4)?,
            })
        })
        .map_err(|e| format!("Membaca memory_facts gagal: {e}"))?
        .filter_map(Result::ok)
        .collect::<Vec<_>>();
    Ok(rows)
}

#[tauri::command]
pub fn memory_add_fact(
    db: State<'_, DatabaseState>,
    template_id: String,
    fact: String,
    category: Option<String>,
) -> Result<MemoryFact, String> {
    let clean_fact = fact.trim().to_string();
    if clean_fact.is_empty() {
        return Err("Fakta memori tidak boleh kosong".to_string());
    }
    let clean_cat = category
        .filter(|c| !c.trim().is_empty())
        .unwrap_or_else(|| "general".to_string());
    let tpl = template_id.trim().to_string();
    let ts = now_ms();
    let id = format!("fact-{ts}");

    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute(
        "INSERT INTO memory_facts (id, template_id, fact, category, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![id, tpl, clean_fact, clean_cat, ts],
    )
    .map_err(|e| format!("Gagal menyimpan fakta memori: {e}"))?;

    Ok(MemoryFact {
        id,
        template_id: tpl,
        fact: clean_fact,
        category: clean_cat,
        created_at: ts,
    })
}

#[tauri::command]
pub fn memory_delete_fact(db: State<'_, DatabaseState>, id: String) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute("DELETE FROM memory_facts WHERE id = ?1", [id.trim()])
        .map_err(|e| format!("Gagal menghapus fakta memori: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn memory_get_summary(
    db: State<'_, DatabaseState>,
    template_id: String,
) -> Result<Option<ConversationSummary>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    let res = conn.query_row(
        "SELECT template_id, summary, message_count, updated_at
         FROM conversation_summaries
         WHERE template_id = ?1",
        [template_id.trim()],
        |row| {
            Ok(ConversationSummary {
                template_id: row.get(0)?,
                summary: row.get(1)?,
                message_count: row.get(2)?,
                updated_at: row.get(3)?,
            })
        },
    );
    match res {
        Ok(s) => Ok(Some(s)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(format!("Gagal membaca ringkasan percakapan: {e}")),
    }
}

#[tauri::command]
pub fn memory_clear_summary(
    db: State<'_, DatabaseState>,
    template_id: String,
) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock terganggu".to_string())?;
    conn.execute(
        "DELETE FROM conversation_summaries WHERE template_id = ?1",
        [template_id.trim()],
    )
    .map_err(|e| format!("Gagal menghapus ringkasan percakapan: {e}"))?;
    Ok(())
}

#[tauri::command]
pub async fn memory_process_turn(
    app: tauri::AppHandle,
    template_id: String,
    user_text: String,
    assistant_text: String,
) -> Result<(), String> {
    use tauri::Manager;
    tauri::async_runtime::spawn_blocking(move || {
        let db = app.state::<DatabaseState>();
        let conn = db
            .conn
            .lock()
            .map_err(|_| "Database lock terganggu".to_string())?;
        let tpl = template_id.trim();
        let ts = now_ms();

        // 1. Extract & deduplicate facts
        let candidates = extract_candidate_facts(&user_text);
        for (idx, (fact, cat)) in candidates.into_iter().enumerate() {
            let exists: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM memory_facts WHERE template_id = ?1 AND lower(fact) = lower(?2)",
                    params![tpl, fact],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            if exists == 0 {
                let id = format!("fact-{}-{}", ts, idx);
                let _ = conn.execute(
                    "INSERT INTO memory_facts (id, template_id, fact, category, created_at)
                     VALUES (?1, ?2, ?3, ?4, ?5)",
                    params![id, tpl, fact, cat, ts + idx as i64],
                );
            }
        }

        // 2. Update rolling conversation summary
        let (prev_summary, prev_count): (String, i64) = conn
            .query_row(
                "SELECT summary, message_count FROM conversation_summaries WHERE template_id = ?1",
                [tpl],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap_or_else(|_| (String::new(), 0));

        let next_summary = merge_rolling_summary(&prev_summary, &user_text, &assistant_text);
        conn.execute(
            "INSERT OR REPLACE INTO conversation_summaries (template_id, summary, message_count, updated_at)
             VALUES (?1, ?2, ?3, ?4)",
            params![tpl, next_summary, prev_count + 1, ts],
        )
        .map_err(|e| format!("Gagal memperbarui ringkasan percakapan: {e}"))?;

        Ok(())
    })
    .await
    .map_err(|e| format!("Task memori terhenti: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_identity_and_preference_facts() {
        let facts = extract_candidate_facts("Halo! Nama saya Deryana. Aku suka kopi hitam.");
        assert_eq!(facts.len(), 2);
        assert_eq!(facts[0].0, "Nama user: Deryana");
        assert_eq!(facts[1].0, "User suka: kopi hitam");
    }

    #[test]
    fn merges_rolling_summary_within_bounds() {
        let s1 = merge_rolling_summary("", "Halo", "Hai!");
        let s2 = merge_rolling_summary(&s1, "Lagi ngapain?", "Lagi santai nih.");
        assert!(s2.contains("User: Halo -> Pet: Hai!"));
        assert!(s2.contains("User: Lagi ngapain? -> Pet: Lagi santai nih."));
    }
}
