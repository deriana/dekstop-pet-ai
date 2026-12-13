use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;
use tauri::ipc::Channel;
use tauri::State;
use tokio::sync::oneshot;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AiChatOptions {
    pub temperature: Option<f32>,
    pub max_tokens: Option<u32>,
    pub num_ctx: Option<u32>,
    pub keep_alive: Option<String>,
    pub think: Option<bool>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase", tag = "event", content = "data")]
pub enum ChatEvent {
    Delta { text: String },
    Done { text: String },
    Error { message: String },
    Cancelled,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Provider {
    Ollama,
    OpenaiCompatible,
    Gemini,
    Anthropic,
    Openrouter,
}

impl Provider {
    pub fn from_id_or_label(raw: &str) -> Self {
        match raw.trim().to_ascii_lowercase().as_str() {
            "ollama" | "ollama (lokal)" => Self::Ollama,
            "gemini" | "google gemini" => Self::Gemini,
            "anthropic" | "anthropic claude" => Self::Anthropic,
            "openrouter" => Self::Openrouter,
            _ => Self::OpenaiCompatible,
        }
    }

    fn default_endpoint(self) -> &'static str {
        match self {
            Self::Ollama => "http://localhost:11434",
            Self::OpenaiCompatible => "https://api.openai.com/v1",
            Self::Gemini => "https://generativelanguage.googleapis.com",
            Self::Anthropic => "https://api.anthropic.com",
            Self::Openrouter => "https://openrouter.ai/api/v1",
        }
    }

    fn default_model(self) -> &'static str {
        match self {
            Self::Ollama => "qwen2.5:3b",
            Self::OpenaiCompatible => "gpt-4o-mini",
            Self::Gemini => "gemini-2.5-flash",
            Self::Anthropic => "claude-3-5-haiku-latest",
            Self::Openrouter => "google/gemini-2.5-flash",
        }
    }
}

pub struct AiState {
    pub client: reqwest::Client,
    inflight: Mutex<HashMap<String, oneshot::Sender<()>>>,
}

impl AiState {
    pub fn new() -> Result<Self, String> {
        let client = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(120))
            .build()
            .map_err(|e| format!("Gagal membangun HTTP client AI: {}", e.without_url()))?;
        Ok(Self {
            client,
            inflight: Mutex::new(HashMap::new()),
        })
    }

    fn register_cancel(&self, request_id: &str) -> oneshot::Receiver<()> {
        let (tx, rx) = oneshot::channel();
        if let Ok(mut map) = self.inflight.lock() {
            map.insert(request_id.to_string(), tx);
        }
        rx
    }

    fn clear_request(&self, request_id: &str) {
        if let Ok(mut map) = self.inflight.lock() {
            map.remove(request_id);
        }
    }

    fn cancel_request(&self, request_id: &str) -> bool {
        if let Ok(mut map) = self.inflight.lock() {
            if let Some(tx) = map.remove(request_id) {
                let _ = tx.send(());
                return true;
            }
        }
        false
    }
}

#[derive(Deserialize)]
struct OllamaTagsResponse {
    models: Option<Vec<OllamaTagModel>>,
}

#[derive(Deserialize)]
struct OllamaTagModel {
    name: Option<String>,
}

fn normalize_endpoint(raw: &str, fallback: &str) -> String {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        fallback.to_string()
    }
}

fn map_request_error(err: reqwest::Error) -> String {
    if err.is_timeout() {
        "timeout".to_string()
    } else {
        err.without_url().to_string()
    }
}

fn extract_error_detail(body: &str) -> String {
    if let Ok(json) = serde_json::from_str::<Value>(body) {
        if let Some(msg) = json
            .get("error")
            .and_then(|e| e.get("message").or(Some(e)))
            .and_then(Value::as_str)
        {
            return msg.to_string();
        }
        if let Some(msg) = json.get("message").and_then(Value::as_str) {
            return msg.to_string();
        }
    }
    body.chars().take(180).collect()
}

fn map_http_error(status: reqwest::StatusCode, body: &str) -> String {
    let code = status.as_u16();
    let detail = extract_error_detail(body);
    if code == 401 || code == 403 {
        return format!("auth_error: {detail}");
    }
    if code == 404 || detail.to_lowercase().contains("not found") {
        return "model_missing".to_string();
    }
    format!("http_{code}: {detail}")
}

async fn send_with_cancel(
    req: reqwest::RequestBuilder,
    cancel_rx: &mut oneshot::Receiver<()>,
) -> Result<reqwest::Response, String> {
    tokio::select! {
        _ = &mut *cancel_rx => Err("cancelled".to_string()),
        res = req.send() => res.map_err(map_request_error),
    }
}

async fn send_and_parse_json(
    req: reqwest::RequestBuilder,
    cancel_rx: &mut oneshot::Receiver<()>,
) -> Result<Value, String> {
    let resp = send_with_cancel(req, cancel_rx).await?;
    let status = resp.status();
    let body = tokio::select! {
        _ = &mut *cancel_rx => return Err("cancelled".to_string()),
        res = resp.text() => res.map_err(map_request_error)?,
    };
    if !status.is_success() {
        return Err(map_http_error(status, &body));
    }
    serde_json::from_str::<Value>(&body).map_err(|e| format!("invalid_json: {e}"))
}

async fn stream_ollama_chat(
    resp: reqwest::Response,
    cancel_rx: &mut oneshot::Receiver<()>,
    on_event: &Channel<ChatEvent>,
) -> Result<String, String> {
    let mut resp = resp;
    let mut buffer = String::new();
    let mut full_text = String::new();

    loop {
        let chunk_opt = tokio::select! {
            _ = &mut *cancel_rx => return Err("cancelled".to_string()),
            res = resp.chunk() => res.map_err(map_request_error)?,
        };
        let Some(chunk) = chunk_opt else {
            break;
        };
        buffer.push_str(&String::from_utf8_lossy(&chunk));

        while let Some(pos) = buffer.find('\n') {
            let line = buffer[..pos].trim().to_string();
            buffer.drain(..=pos);
            if line.is_empty() {
                continue;
            }
            let json: Value = match serde_json::from_str(&line) {
                Ok(v) => v,
                Err(_) => continue,
            };
            if let Some(err) = json.get("error").and_then(Value::as_str) {
                return Err(err.to_string());
            }
            if let Some(delta) = json.pointer("/message/content").and_then(Value::as_str) {
                if !delta.is_empty() {
                    full_text.push_str(delta);
                    let _ = on_event.send(ChatEvent::Delta {
                        text: delta.to_string(),
                    });
                }
            }
        }
    }

    let trailing = buffer.trim();
    if !trailing.is_empty() {
        if let Ok(json) = serde_json::from_str::<Value>(trailing) {
            if let Some(err) = json.get("error").and_then(Value::as_str) {
                return Err(err.to_string());
            }
            if let Some(delta) = json.pointer("/message/content").and_then(Value::as_str) {
                if !delta.is_empty() {
                    full_text.push_str(delta);
                    let _ = on_event.send(ChatEvent::Delta {
                        text: delta.to_string(),
                    });
                }
            }
        }
    }

    Ok(full_text.trim().to_string())
}

async fn stream_openai_chat(
    resp: reqwest::Response,
    cancel_rx: &mut oneshot::Receiver<()>,
    on_event: &Channel<ChatEvent>,
) -> Result<String, String> {
    let mut resp = resp;
    let mut buffer = String::new();
    let mut full_text = String::new();

    loop {
        let chunk_opt = tokio::select! {
            _ = &mut *cancel_rx => return Err("cancelled".to_string()),
            res = resp.chunk() => res.map_err(map_request_error)?,
        };
        let Some(chunk) = chunk_opt else {
            break;
        };
        buffer.push_str(&String::from_utf8_lossy(&chunk));

        while let Some(pos) = buffer.find('\n') {
            let raw_line = buffer[..pos].trim().to_string();
            buffer.drain(..=pos);
            if raw_line.is_empty() || raw_line.starts_with(':') {
                continue;
            }
            let Some(data) = raw_line.strip_prefix("data:") else {
                continue;
            };
            let payload = data.trim();
            if payload == "[DONE]" {
                return Ok(full_text.trim().to_string());
            }
            let json: Value = match serde_json::from_str(payload) {
                Ok(v) => v,
                Err(_) => continue,
            };
            if let Some(err) = json
                .pointer("/error/message")
                .or_else(|| json.get("error"))
                .and_then(Value::as_str)
            {
                return Err(err.to_string());
            }
            if let Some(delta) = json
                .pointer("/choices/0/delta/content")
                .and_then(Value::as_str)
            {
                if !delta.is_empty() {
                    full_text.push_str(delta);
                    let _ = on_event.send(ChatEvent::Delta {
                        text: delta.to_string(),
                    });
                }
            }
        }
    }

    Ok(full_text.trim().to_string())
}

#[tauri::command]
pub async fn ollama_tags(
    state: State<'_, AiState>,
    endpoint: String,
) -> Result<Vec<String>, String> {
    let base = normalize_endpoint(&endpoint, Provider::Ollama.default_endpoint());
    let resp = state
        .client
        .get(format!("{base}/api/tags"))
        .timeout(Duration::from_secs(4))
        .send()
        .await
        .map_err(map_request_error)?;

    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }

    let data: OllamaTagsResponse = resp.json().await.map_err(map_request_error)?;
    Ok(data
        .models
        .unwrap_or_default()
        .into_iter()
        .filter_map(|m| m.name)
        .collect())
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiConnectionTestResult {
    pub ok: bool,
    pub models: Vec<String>,
    pub message: String,
}

#[tauri::command]
pub async fn ai_test_connection(
    state: State<'_, AiState>,
    provider: String,
    endpoint: String,
    api_key: String,
) -> Result<AiConnectionTestResult, String> {
    let kind = Provider::from_id_or_label(&provider);
    let base = normalize_endpoint(&endpoint, kind.default_endpoint());
    let key_input = api_key.trim().to_string();
    let effective_key = if key_input.is_empty() {
        crate::secrets::get_provider_api_key_internal(&provider).unwrap_or_default()
    } else {
        key_input
    };
    let trimmed_key = effective_key.trim();

    let (ok, models, message) = match kind {
        Provider::Ollama => {
            match state
                .client
                .get(format!("{base}/api/tags"))
                .timeout(Duration::from_secs(5))
                .send()
                .await
            {
                Ok(resp) if resp.status().is_success() => {
                    let data = resp.json::<OllamaTagsResponse>().await.ok();
                    let list: Vec<String> = data
                        .and_then(|d| d.models)
                        .unwrap_or_default()
                        .into_iter()
                        .filter_map(|m| m.name)
                        .collect();
                    (
                        true,
                        list.clone(),
                        format!("Terhubung ke Ollama ({} model)", list.len()),
                    )
                }
                Ok(resp) => (false, vec![], format!("Ollama HTTP {}", resp.status().as_u16())),
                Err(e) => (false, vec![], map_request_error(e)),
            }
        }
        Provider::Gemini => {
            if trimmed_key.is_empty() {
                (false, vec![], "API Key Gemini belum diisi".to_string())
            } else {
                let gemini_base = base.trim_end_matches("/v1beta");
                let req = state
                    .client
                    .get(format!("{gemini_base}/v1beta/models"))
                    .header("x-goog-api-key", trimmed_key)
                    .timeout(Duration::from_secs(8));
                match req.send().await {
                    Ok(resp) if resp.status().is_success() => {
                        let json = resp.json::<Value>().await.unwrap_or(Value::Null);
                        let list: Vec<String> = json
                            .get("models")
                            .and_then(Value::as_array)
                            .map(|arr| {
                                arr.iter()
                                    .filter_map(|m| m.get("name").and_then(Value::as_str))
                                    .map(|n| n.trim_start_matches("models/").to_string())
                                    .collect()
                            })
                            .unwrap_or_default();
                        (true, list.clone(), format!("Gemini terhubung ({} model)", list.len()))
                    }
                    Ok(resp) => {
                        let status = resp.status();
                        let body = resp.text().await.unwrap_or_default();
                        (false, vec![], map_http_error(status, &body))
                    }
                    Err(e) => (false, vec![], map_request_error(e)),
                }
            }
        }
        Provider::Anthropic => {
            if trimmed_key.is_empty() {
                (false, vec![], "API Key Anthropic belum diisi".to_string())
            } else {
                let req = state
                    .client
                    .get(format!("{base}/v1/models"))
                    .header("x-api-key", trimmed_key)
                    .header("anthropic-version", "2023-06-01")
                    .timeout(Duration::from_secs(8));
                match req.send().await {
                    Ok(resp) if resp.status().is_success() => {
                        let json = resp.json::<Value>().await.unwrap_or(Value::Null);
                        let list: Vec<String> = json
                            .get("data")
                            .and_then(Value::as_array)
                            .map(|arr| {
                                arr.iter()
                                    .filter_map(|m| m.get("id").and_then(Value::as_str))
                                    .map(|s| s.to_string())
                                    .collect()
                            })
                            .unwrap_or_default();
                        (true, list.clone(), format!("Anthropic terhubung ({} model)", list.len()))
                    }
                    Ok(resp) => {
                        let status = resp.status();
                        let body = resp.text().await.unwrap_or_default();
                        (false, vec![], map_http_error(status, &body))
                    }
                    Err(e) => (false, vec![], map_request_error(e)),
                }
            }
        }
        Provider::OpenaiCompatible | Provider::Openrouter => {
            let mut req = state
                .client
                .get(format!("{base}/models"))
                .timeout(Duration::from_secs(8));
            if !trimmed_key.is_empty() {
                req = req.bearer_auth(trimmed_key);
            }
            match req.send().await {
                Ok(resp) if resp.status().is_success() => {
                    let json = resp.json::<Value>().await.unwrap_or(Value::Null);
                    let list: Vec<String> = json
                        .get("data")
                        .and_then(Value::as_array)
                        .map(|arr| {
                            arr.iter()
                                .filter_map(|m| m.get("id").and_then(Value::as_str))
                                .map(|s| s.to_string())
                                .collect()
                        })
                        .unwrap_or_default();
                    (true, list.clone(), format!("Provider terhubung ({} model)", list.len()))
                }
                Ok(resp) => {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    (false, vec![], map_http_error(status, &body))
                }
                Err(e) => (false, vec![], map_request_error(e)),
            }
        }
    };

    Ok(AiConnectionTestResult { ok, models, message })
}

#[tauri::command]
pub fn ai_cancel(state: State<'_, AiState>, request_id: String) -> bool {
    state.cancel_request(&request_id)
}

#[tauri::command]
pub async fn ai_chat(
    state: State<'_, AiState>,
    provider: String,
    endpoint: String,
    model: String,
    api_key: String,
    messages: Vec<ChatMessage>,
    request_id: Option<String>,
    options: Option<AiChatOptions>,
    on_event: Channel<ChatEvent>,
) -> Result<String, String> {
    let kind = Provider::from_id_or_label(&provider);
    let base = normalize_endpoint(&endpoint, kind.default_endpoint());
    let clean_model = if model.trim().is_empty() {
        kind.default_model().to_string()
    } else {
        model.trim().to_string()
    };
    let trimmed_key_input = api_key.trim().to_string();
    let effective_key = if trimmed_key_input.is_empty() {
        crate::secrets::get_provider_api_key_internal(&provider).unwrap_or_default()
    } else {
        trimmed_key_input
    };
    let trimmed_key = effective_key.trim();
    let opts = options.unwrap_or_default();
    let temperature = opts.temperature.unwrap_or(0.75).clamp(0.0, 2.0);
    let max_tokens = opts.max_tokens.unwrap_or(300).clamp(16, 8192);
    let num_ctx = opts.num_ctx.unwrap_or(4096).clamp(512, 65536);
    let keep_alive = opts
        .keep_alive
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "5m".to_string());
    let think = opts.think.unwrap_or(false);

    let req_id = request_id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| format!("req-{}", std::process::id()));
    let mut cancel_rx = state.register_cancel(&req_id);

    let outcome = async {
        let content = match kind {
            Provider::Ollama => {
                let payload = serde_json::json!({
                    "model": clean_model,
                    "messages": messages,
                    "stream": true,
                    "keep_alive": keep_alive,
                    "think": think,
                    "options": {
                        "temperature": temperature,
                        "num_predict": max_tokens,
                        "num_ctx": num_ctx
                    }
                });
                let req = state
                    .client
                    .post(format!("{base}/api/chat"))
                    .timeout(Duration::from_secs(90))
                    .json(&payload);
                let resp = send_with_cancel(req, &mut cancel_rx).await?;
                let status = resp.status();
                if !status.is_success() {
                    let body = resp.text().await.map_err(map_request_error)?;
                    return Err(map_http_error(status, &body));
                }
                stream_ollama_chat(resp, &mut cancel_rx, &on_event).await?
            }
            Provider::OpenaiCompatible | Provider::Openrouter => {
                let payload = serde_json::json!({
                    "model": clean_model,
                    "messages": messages,
                    "stream": true,
                    "temperature": temperature,
                    "max_tokens": max_tokens
                });
                let mut req = state
                    .client
                    .post(format!("{base}/chat/completions"))
                    .timeout(Duration::from_secs(90))
                    .json(&payload);
                if !trimmed_key.is_empty() {
                    req = req.bearer_auth(trimmed_key);
                }
                let resp = send_with_cancel(req, &mut cancel_rx).await?;
                let status = resp.status();
                if !status.is_success() {
                    let body = resp.text().await.map_err(map_request_error)?;
                    return Err(map_http_error(status, &body));
                }
                stream_openai_chat(resp, &mut cancel_rx, &on_event).await?
            }
            Provider::Gemini => {
                let gemini_base = base.trim_end_matches("/v1beta");
                let url = format!("{gemini_base}/v1beta/models/{clean_model}:generateContent");
                let system_prompt: String = messages
                    .iter()
                    .filter(|m| m.role == "system")
                    .map(|m| m.content.as_str())
                    .collect::<Vec<_>>()
                    .join("\n\n");
                let contents: Vec<Value> = messages
                    .iter()
                    .filter(|m| m.role != "system")
                    .map(|m| {
                        let role = if m.role == "assistant" { "model" } else { "user" };
                        serde_json::json!({
                            "role": role,
                            "parts": [{ "text": m.content }]
                        })
                    })
                    .collect();
                let mut payload = serde_json::json!({
                    "contents": contents,
                    "generationConfig": {
                        "temperature": temperature,
                        "maxOutputTokens": max_tokens
                    }
                });
                if !system_prompt.trim().is_empty() {
                    payload["systemInstruction"] = serde_json::json!({
                        "parts": [{ "text": system_prompt }]
                    });
                }
                let req = state
                    .client
                    .post(url)
                    .header("x-goog-api-key", trimmed_key)
                    .timeout(Duration::from_secs(90))
                    .json(&payload);
                let json = send_and_parse_json(req, &mut cancel_rx).await?;
                let text = json
                    .pointer("/candidates/0/content/parts/0/text")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .trim()
                    .to_string();
                if !text.is_empty() {
                    let _ = on_event.send(ChatEvent::Delta { text: text.clone() });
                }
                text
            }
            Provider::Anthropic => {
                let system_prompt: String = messages
                    .iter()
                    .filter(|m| m.role == "system")
                    .map(|m| m.content.as_str())
                    .collect::<Vec<_>>()
                    .join("\n\n");
                let chat_msgs: Vec<Value> = messages
                    .iter()
                    .filter(|m| m.role != "system")
                    .map(|m| {
                        let role = if m.role == "assistant" {
                            "assistant"
                        } else {
                            "user"
                        };
                        serde_json::json!({ "role": role, "content": m.content })
                    })
                    .collect();
                let mut payload = serde_json::json!({
                    "model": clean_model,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                    "messages": chat_msgs
                });
                if !system_prompt.trim().is_empty() {
                    payload["system"] = Value::String(system_prompt);
                }
                let req = state
                    .client
                    .post(format!("{base}/v1/messages"))
                    .header("x-api-key", trimmed_key)
                    .header("anthropic-version", "2023-06-01")
                    .timeout(Duration::from_secs(90))
                    .json(&payload);
                let json = send_and_parse_json(req, &mut cancel_rx).await?;
                let text = json
                    .pointer("/content/0/text")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .trim()
                    .to_string();
                if !text.is_empty() {
                    let _ = on_event.send(ChatEvent::Delta { text: text.clone() });
                }
                text
            }
        };

        if content.is_empty() {
            return Err("empty_response".to_string());
        }
        Ok(content)
    }
    .await;

    state.clear_request(&req_id);

    match &outcome {
        Ok(text) => {
            let _ = on_event.send(ChatEvent::Done { text: text.clone() });
        }
        Err(msg) if msg == "cancelled" => {
            let _ = on_event.send(ChatEvent::Cancelled);
        }
        Err(msg) => {
            let _ = on_event.send(ChatEvent::Error {
                message: msg.clone(),
            });
        }
    }

    outcome
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_provider_ids_and_legacy_labels() {
        assert_eq!(Provider::from_id_or_label("ollama"), Provider::Ollama);
        assert_eq!(
            Provider::from_id_or_label("Ollama (Lokal)"),
            Provider::Ollama
        );
        assert_eq!(Provider::from_id_or_label("Google Gemini"), Provider::Gemini);
        assert_eq!(
            Provider::from_id_or_label("anthropic"),
            Provider::Anthropic
        );
        assert_eq!(
            Provider::from_id_or_label("OpenRouter"),
            Provider::Openrouter
        );
        assert_eq!(
            Provider::from_id_or_label("custom"),
            Provider::OpenaiCompatible
        );
    }

    #[test]
    fn normalizes_http_endpoints_with_fallback() {
        assert_eq!(
            normalize_endpoint("https://api.openai.com/v1/", "http://fallback"),
            "https://api.openai.com/v1"
        );
        assert_eq!(
            normalize_endpoint("ftp://bad.example", "http://localhost:11434"),
            "http://localhost:11434"
        );
    }

    #[test]
    fn maps_http_errors_to_semantic_codes() {
        assert!(map_http_error(reqwest::StatusCode::UNAUTHORIZED, "{}").starts_with("auth_error:"));
        assert_eq!(
            map_http_error(reqwest::StatusCode::NOT_FOUND, "{}"),
            "model_missing"
        );
    }
}
