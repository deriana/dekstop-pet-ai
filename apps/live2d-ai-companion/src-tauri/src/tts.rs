use base64::{engine::general_purpose::STANDARD, Engine as _};
use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
use serde::Serialize;
use serde_json::{json, Value};
use std::time::Duration;

fn normalize_base(endpoint: &str, fallback: &str) -> String {
    let trimmed = endpoint.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

fn lang_code(lang: &str) -> &'static str {
    match lang {
        "English" => "en",
        "日本語" => "ja",
        _ => "id",
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TtsConnectionResult {
    pub ok: bool,
    pub message: String,
    pub voices: Vec<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TtsAudioResult {
    pub audio_base64: String,
    pub mime_type: String,
}

#[tauri::command]
pub async fn tts_test_connection(
    provider: String,
    endpoint: String,
) -> Result<TtsConnectionResult, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    match provider.as_str() {
        "webspeech" => Ok(TtsConnectionResult {
            ok: true,
            message: "Web Speech API siap digunakan (built-in OS/Browser).".to_string(),
            voices: vec![],
        }),
        "voicevox" => {
            let base = normalize_base(&endpoint, "http://127.0.0.1:50021");
            match client.get(format!("{base}/speakers")).send().await {
                Ok(resp) if resp.status().is_success() => {
                    let arr = resp.json::<Vec<Value>>().await.unwrap_or_default();
                    let mut voices = Vec::new();
                    for sp in &arr {
                        if let Some(name) = sp.get("name").and_then(Value::as_str) {
                            if let Some(styles) = sp.get("styles").and_then(Value::as_array) {
                                for st in styles {
                                    if let (Some(sname), Some(id)) = (
                                        st.get("name").and_then(Value::as_str),
                                        st.get("id").and_then(Value::as_i64),
                                    ) {
                                        voices.push(format!("{id}:{name} ({sname})"));
                                    }
                                }
                            }
                        }
                    }
                    Ok(TtsConnectionResult {
                        ok: true,
                        message: format!("VOICEVOX terhubung ({} speaker style).", voices.len()),
                        voices,
                    })
                }
                Ok(resp) => Ok(TtsConnectionResult {
                    ok: false,
                    message: format!("VOICEVOX merespons HTTP {}.", resp.status().as_u16()),
                    voices: vec![],
                }),
                Err(e) => Ok(TtsConnectionResult {
                    ok: false,
                    message: format!("Gagal terhubung ke VOICEVOX: {e}"),
                    voices: vec![],
                }),
            }
        }
        "openai_tts" => {
            let base = normalize_base(&endpoint, "https://api.openai.com/v1");
            let key = crate::secrets::get_provider_api_key_internal("openai_compatible")
                .unwrap_or_default();
            if key.trim().is_empty() {
                return Ok(TtsConnectionResult {
                    ok: false,
                    message: "API Key OpenAI-Compatible belum diisi di tab Chat → API Key."
                        .to_string(),
                    voices: vec![],
                });
            }
            match client
                .get(format!("{base}/models"))
                .bearer_auth(key)
                .send()
                .await
            {
                Ok(resp) if resp.status().is_success() => Ok(TtsConnectionResult {
                    ok: true,
                    message: "OpenAI TTS endpoint terhubung.".to_string(),
                    voices: vec![
                        "alloy".into(),
                        "echo".into(),
                        "fable".into(),
                        "onyx".into(),
                        "nova".into(),
                        "shimmer".into(),
                    ],
                }),
                Ok(resp) => Ok(TtsConnectionResult {
                    ok: false,
                    message: format!("OpenAI TTS HTTP {}.", resp.status().as_u16()),
                    voices: vec![],
                }),
                Err(e) => Ok(TtsConnectionResult {
                    ok: false,
                    message: format!("Gagal terhubung ke OpenAI TTS: {e}"),
                    voices: vec![],
                }),
            }
        }
        _ => {
            let fallback = if provider == "gpt_sovits" {
                "http://127.0.0.1:9880"
            } else {
                "http://127.0.0.1:8080/tts"
            };
            let base = normalize_base(&endpoint, fallback);
            match client.get(&base).send().await {
                Ok(resp) => Ok(TtsConnectionResult {
                    ok: resp.status().as_u16() < 500,
                    message: format!("TTS server merespons HTTP {}.", resp.status().as_u16()),
                    voices: vec![],
                }),
                Err(e) => Ok(TtsConnectionResult {
                    ok: false,
                    message: format!("Server TTS tidak terjangkau di {base}: {e}"),
                    voices: vec![],
                }),
            }
        }
    }
}

#[tauri::command]
pub async fn tts_synthesize(
    provider: String,
    endpoint: String,
    text: String,
    voice: String,
    speed: f32,
    lang: String,
) -> Result<TtsAudioResult, String> {
    let clean_text = text.trim();
    if clean_text.is_empty() {
        return Err("Teks TTS kosong".to_string());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    match provider.as_str() {
        "voicevox" => {
            let base = normalize_base(&endpoint, "http://127.0.0.1:50021");
            let speaker_id: i64 = voice
                .split(':')
                .next()
                .and_then(|s| s.trim().parse::<i64>().ok())
                .unwrap_or(1);
            let encoded = utf8_percent_encode(clean_text, NON_ALPHANUMERIC).to_string();
            let q_resp = client
                .post(format!(
                    "{base}/audio_query?text={encoded}&speaker={speaker_id}"
                ))
                .send()
                .await
                .map_err(|e| format!("VOICEVOX audio_query gagal: {e}"))?;
            if !q_resp.status().is_success() {
                return Err(format!("VOICEVOX audio_query HTTP {}", q_resp.status()));
            }
            let mut query_json = q_resp
                .json::<Value>()
                .await
                .map_err(|e| format!("VOICEVOX query JSON error: {e}"))?;
            if let Some(obj) = query_json.as_object_mut() {
                obj.insert("speedScale".to_string(), json!(speed));
            }
            let s_resp = client
                .post(format!("{base}/synthesis?speaker={speaker_id}"))
                .json(&query_json)
                .send()
                .await
                .map_err(|e| format!("VOICEVOX synthesis gagal: {e}"))?;
            if !s_resp.status().is_success() {
                return Err(format!("VOICEVOX synthesis HTTP {}", s_resp.status()));
            }
            let bytes = s_resp
                .bytes()
                .await
                .map_err(|e| format!("Gagal membaca audio VOICEVOX: {e}"))?;
            Ok(TtsAudioResult {
                audio_base64: STANDARD.encode(&bytes),
                mime_type: "audio/wav".to_string(),
            })
        }
        "gpt_sovits" => {
            let base = normalize_base(&endpoint, "http://127.0.0.1:9880");
            let clean_voice = voice.trim().trim_start_matches("gpt-sovits:");
            let resp = client
                .post(format!("{base}/tts"))
                .json(&json!({
                    "text": clean_text,
                    "text_lang": lang_code(&lang),
                    "ref_audio_path": clean_voice,
                    "speed_factor": speed,
                }))
                .send()
                .await
                .map_err(|e| format!("GPT-SoVITS request gagal: {e}"))?;
            if !resp.status().is_success() {
                let msg = resp.text().await.unwrap_or_default();
                return Err(format!("GPT-SoVITS error: {msg}"));
            }
            let mime = resp
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("audio/wav")
                .split(';')
                .next()
                .unwrap_or("audio/wav")
                .to_string();
            let bytes = resp
                .bytes()
                .await
                .map_err(|e| format!("Gagal membaca audio GPT-SoVITS: {e}"))?;
            Ok(TtsAudioResult {
                audio_base64: STANDARD.encode(&bytes),
                mime_type: mime,
            })
        }
        "openai_tts" => {
            let base = normalize_base(&endpoint, "https://api.openai.com/v1");
            let key = crate::secrets::get_provider_api_key_internal("openai_compatible")
                .unwrap_or_default();
            if key.trim().is_empty() {
                return Err("API Key OpenAI belum diisi.".to_string());
            }
            let chosen_voice = if voice.trim().is_empty() {
                "alloy"
            } else {
                voice.trim()
            };
            let resp = client
                .post(format!("{base}/audio/speech"))
                .bearer_auth(key)
                .json(&json!({
                    "model": "tts-1",
                    "input": clean_text,
                    "voice": chosen_voice,
                    "speed": speed,
                }))
                .send()
                .await
                .map_err(|e| format!("OpenAI TTS gagal: {e}"))?;
            if !resp.status().is_success() {
                let msg = resp.text().await.unwrap_or_default();
                return Err(format!("OpenAI TTS error: {msg}"));
            }
            let bytes = resp
                .bytes()
                .await
                .map_err(|e| format!("Gagal membaca audio OpenAI TTS: {e}"))?;
            Ok(TtsAudioResult {
                audio_base64: STANDARD.encode(&bytes),
                mime_type: "audio/mpeg".to_string(),
            })
        }
        _ => {
            let base = normalize_base(&endpoint, "http://127.0.0.1:8080/tts");
            let resp = client
                .post(&base)
                .json(&json!({
                    "text": clean_text,
                    "voice": voice.trim(),
                    "speed": speed,
                    "lang": lang_code(&lang),
                }))
                .send()
                .await
                .map_err(|e| format!("Custom TTS gagal: {e}"))?;
            if !resp.status().is_success() {
                return Err(format!("Custom TTS HTTP {}", resp.status()));
            }
            let mime = resp
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or("audio/wav")
                .split(';')
                .next()
                .unwrap_or("audio/wav")
                .to_string();
            let bytes = resp
                .bytes()
                .await
                .map_err(|e| format!("Gagal membaca audio Custom TTS: {e}"))?;
            Ok(TtsAudioResult {
                audio_base64: STANDARD.encode(&bytes),
                mime_type: mime,
            })
        }
    }
}
