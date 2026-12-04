use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Clone, Copy)]
enum ProviderKind {
    Ollama,
    OpenAiCompatible,
    Gemini,
    Anthropic,
}

impl ProviderKind {
    fn from_label(label: &str) -> Self {
        match label.trim() {
            "Ollama (Lokal)" => Self::Ollama,
            "Google Gemini" => Self::Gemini,
            "Anthropic Claude" => Self::Anthropic,
            _ => Self::OpenAiCompatible,
        }
    }

    fn default_endpoint(self) -> &'static str {
        match self {
            Self::Ollama => "http://localhost:11434",
            Self::OpenAiCompatible => "https://api.openai.com/v1",
            Self::Gemini => "https://generativelanguage.googleapis.com",
            Self::Anthropic => "https://api.anthropic.com",
        }
    }

    fn default_model(self) -> &'static str {
        match self {
            Self::Ollama => "qwen2.5:3b",
            Self::OpenAiCompatible => "gpt-4o-mini",
            Self::Gemini => "gemini-2.5-flash",
            Self::Anthropic => "claude-3-5-haiku-latest",
        }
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

fn build_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .map_err(|e| e.to_string())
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
        err.to_string()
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

async fn send_and_parse_json(req: reqwest::RequestBuilder) -> Result<Value, String> {
    let resp = req.send().await.map_err(map_request_error)?;
    let status = resp.status();
    let body = resp.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(map_http_error(status, &body));
    }
    serde_json::from_str::<Value>(&body).map_err(|e| format!("invalid_json: {e}"))
}

#[tauri::command]
pub async fn ollama_tags(endpoint: String) -> Result<Vec<String>, String> {
    let base = normalize_endpoint(&endpoint, ProviderKind::Ollama.default_endpoint());
    let client = build_client(4)?;
    let resp = client
        .get(format!("{base}/api/tags"))
        .send()
        .await
        .map_err(map_request_error)?;

    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }

    let data: OllamaTagsResponse = resp.json().await.map_err(|e| e.to_string())?;
    Ok(data
        .models
        .unwrap_or_default()
        .into_iter()
        .filter_map(|m| m.name)
        .collect())
}

#[tauri::command]
pub async fn ai_chat(
    provider: String,
    endpoint: String,
    model: String,
    api_key: String,
    messages: Vec<ChatMessage>,
) -> Result<String, String> {
    let kind = ProviderKind::from_label(&provider);
    let base = normalize_endpoint(&endpoint, kind.default_endpoint());
    let clean_model = if model.trim().is_empty() {
        kind.default_model().to_string()
    } else {
        model.trim().to_string()
    };
    let trimmed_key = api_key.trim();
    let client = build_client(60)?;

    let content = match kind {
        ProviderKind::Ollama => {
            let payload = serde_json::json!({
                "model": clean_model,
                "messages": messages,
                "stream": false,
                "options": { "temperature": 0.75, "num_predict": 220 }
            });
            let json = send_and_parse_json(client.post(format!("{base}/api/chat")).json(&payload))
                .await?;
            if let Some(err) = json.get("error").and_then(Value::as_str) {
                return Err(err.to_string());
            }
            json.pointer("/message/content")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string()
        }
        ProviderKind::OpenAiCompatible => {
            let payload = serde_json::json!({
                "model": clean_model,
                "messages": messages,
                "temperature": 0.75,
                "max_tokens": 300
            });
            let mut req = client
                .post(format!("{base}/chat/completions"))
                .json(&payload);
            if !trimmed_key.is_empty() {
                req = req.bearer_auth(trimmed_key);
            }
            let json = send_and_parse_json(req).await?;
            json.pointer("/choices/0/message/content")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string()
        }
        ProviderKind::Gemini => {
            let gemini_base = base.trim_end_matches("/v1beta");
            let url = format!(
                "{gemini_base}/v1beta/models/{clean_model}:generateContent?key={trimmed_key}"
            );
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
            let payload = serde_json::json!({
                "contents": contents,
                "generationConfig": { "temperature": 0.75, "maxOutputTokens": 300 }
            });
            let json = send_and_parse_json(client.post(url).json(&payload)).await?;
            json.pointer("/candidates/0/content/parts/0/text")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string()
        }
        ProviderKind::Anthropic => {
            let system_prompt: String = messages
                .iter()
                .filter(|m| m.role == "system")
                .map(|m| m.content.as_str())
                .collect::<Vec<_>>()
                .join("\n");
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
                "max_tokens": 300,
                "messages": chat_msgs
            });
            if !system_prompt.is_empty() {
                payload["system"] = Value::String(system_prompt);
            }
            let req = client
                .post(format!("{base}/v1/messages"))
                .header("x-api-key", trimmed_key)
                .header("anthropic-version", "2023-06-01")
                .json(&payload);
            let json = send_and_parse_json(req).await?;
            json.pointer("/content/0/text")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string()
        }
    };

    if content.is_empty() {
        return Err("empty_response".to_string());
    }
    Ok(content)
}
