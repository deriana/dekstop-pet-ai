use std::{
    fs,
    io::{self, Read},
    path::{Component, Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use percent_encoding::{percent_decode_str, utf8_percent_encode, AsciiSet, CONTROLS};
use serde::Serialize;
use serde_json::{json, Value};
use tauri::{http, AppHandle, Manager, UriSchemeContext};

const PATH_ENCODE_SET: &AsciiSet = &CONTROLS
    .add(b' ')
    .add(b'#')
    .add(b'%')
    .add(b'?')
    .add(b'[')
    .add(b']')
    .add(b'\\');

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportedModelPayload {
    pub id: String,
    pub name: String,
    pub subtitle: String,
    pub model_url: String,
    pub format: String,
    pub expressions_count: usize,
    pub motions_count: usize,
}

fn custom_models_root(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Gagal mendapatkan direktori AppData: {e}"))?
        .join("custom-models");
    fs::create_dir_all(&dir).map_err(|e| format!("Gagal membuat folder custom-models: {e}"))?;
    Ok(dir)
}

fn build_model_protocol_url(model_id: &str, rel_manifest: &Path) -> String {
    let encoded_segments: Vec<String> = rel_manifest
        .components()
        .filter_map(|c| match c {
            Component::Normal(s) => Some(
                utf8_percent_encode(&s.to_string_lossy(), PATH_ENCODE_SET).to_string(),
            ),
            _ => None,
        })
        .collect();
    let rel_path = encoded_segments.join("/");

    #[cfg(target_os = "windows")]
    {
        format!("http://ruriru-model.localhost/{model_id}/{rel_path}")
    }
    #[cfg(not(target_os = "windows"))]
    {
        format!("ruriru-model://localhost/{model_id}/{rel_path}")
    }
}

fn mime_for_path(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("json") => "application/json; charset=utf-8",
        Some("png") => "image/png",
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("moc3") => "application/octet-stream",
        Some("wav") => "audio/wav",
        Some("mp3") => "audio/mpeg",
        Some("ogg") => "audio/ogg",
        _ => "application/octet-stream",
    }
}

/// Serves uploaded Live2D model files from `<app_data_dir>/custom-models/`
/// via the `ruriru-model://` custom URI scheme across Windows, Linux, and macOS.
pub fn handle_model_protocol<R: tauri::Runtime>(
    ctx: UriSchemeContext<'_, R>,
    request: http::Request<Vec<u8>>,
) -> http::Response<Vec<u8>> {
    let build_err = |status: u16, msg: &str| {
        http::Response::builder()
            .status(status)
            .header("Access-Control-Allow-Origin", "*")
            .header("Content-Type", "text/plain; charset=utf-8")
            .body(msg.as_bytes().to_vec())
            .unwrap()
    };

    let Ok(base_dir) = ctx.app_handle().path().app_data_dir() else {
        return build_err(500, "AppData unavailable");
    };
    let root = base_dir.join("custom-models");
    let Ok(canonical_root) = fs::canonicalize(&root) else {
        return build_err(404, "No custom models directory");
    };

    let raw_path = request.uri().path().trim_start_matches('/');
    let mut target = canonical_root.clone();
    for seg in raw_path.split('/') {
        if seg.is_empty() {
            continue;
        }
        let decoded = percent_decode_str(seg).decode_utf8_lossy();
        if decoded == ".." || decoded.contains('/') || decoded.contains('\\') {
            return build_err(403, "Forbidden path segment");
        }
        target.push(decoded.as_ref());
    }

    let Ok(canonical_target) = fs::canonicalize(&target) else {
        return build_err(404, "Model asset not found");
    };
    if !canonical_target.starts_with(&canonical_root) || !canonical_target.is_file() {
        return build_err(403, "Forbidden");
    }

    match fs::read(&canonical_target) {
        Ok(bytes) => http::Response::builder()
            .status(200)
            .header("Access-Control-Allow-Origin", "*")
            .header("Cache-Control", "no-cache")
            .header("Content-Type", mime_for_path(&canonical_target))
            .body(bytes)
            .unwrap(),
        Err(_) => build_err(500, "Failed to read asset"),
    }
}

fn find_first_model3_json(dir: &Path) -> Option<PathBuf> {
    let entries = fs::read_dir(dir).ok()?;
    let mut subdirs = Vec::new();
    let mut found_here: Vec<PathBuf> = Vec::new();

    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name == "__MACOSX" {
            continue;
        }
        if path.is_dir() {
            subdirs.push(path);
        } else if name.to_ascii_lowercase().ends_with(".model3.json") {
            found_here.push(path);
        }
    }

    found_here.sort();
    if let Some(first) = found_here.into_iter().next() {
        return Some(first);
    }

    subdirs.sort();
    for sub in subdirs {
        if let Some(found) = find_first_model3_json(&sub) {
            return Some(found);
        }
    }

    None
}

fn collect_relative_files(base: &Path, current: &Path, suffix: &str, out: &mut Vec<String>) {
    let Ok(entries) = fs::read_dir(current) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name == "__MACOSX" {
            continue;
        }
        if path.is_dir() {
            collect_relative_files(base, &path, suffix, out);
        } else if name.to_ascii_lowercase().ends_with(suffix) {
            if let Ok(rel) = path.strip_prefix(base) {
                let rel_str = rel
                    .components()
                    .filter_map(|c| match c {
                        Component::Normal(s) => Some(s.to_string_lossy().to_string()),
                        _ => None,
                    })
                    .collect::<Vec<_>>()
                    .join("/");
                out.push(rel_str);
            }
        }
    }
}

/// Normalizes a model3.json by auto-registering any sibling `.exp3.json` or `.motion3.json`
/// files that VTube Studio packages sometimes omit from `FileReferences`.
fn normalize_manifest(manifest_path: &Path) -> Result<(PathBuf, usize, usize), String> {
    let model_dir = manifest_path
        .parent()
        .ok_or_else(|| "Manifest tidak memiliki folder induk".to_string())?;
    let raw = fs::read_to_string(manifest_path)
        .map_err(|e| format!("Gagal membaca file .model3.json: {e}"))?;
    let mut doc: Value = serde_json::from_str(&raw)
        .map_err(|e| format!("Format JSON .model3.json tidak valid: {e}"))?;

    let file_refs = doc
        .get_mut("FileReferences")
        .and_then(Value::as_object_mut)
        .ok_or_else(|| "FileReferences tidak ditemukan di .model3.json".to_string())?;

    // Auto-register .exp3.json if Expressions list is empty/missing
    let mut expr_count = file_refs
        .get("Expressions")
        .and_then(Value::as_array)
        .map(|a| a.len())
        .unwrap_or(0);

    if expr_count == 0 {
        let mut exp_files = Vec::new();
        collect_relative_files(model_dir, model_dir, ".exp3.json", &mut exp_files);
        exp_files.sort();
        if !exp_files.is_empty() {
            let expr_entries: Vec<Value> = exp_files
                .iter()
                .map(|rel| {
                    let stem = Path::new(rel)
                        .file_name()
                        .and_then(|s| s.to_str())
                        .unwrap_or(rel)
                        .trim_end_matches(".exp3.json")
                        .trim_end_matches(".EXP3.JSON");
                    json!({ "Name": stem, "File": rel })
                })
                .collect();
            expr_count = expr_entries.len();
            file_refs.insert("Expressions".to_string(), Value::Array(expr_entries));
        }
    }

    // Auto-register .motion3.json if Motions object is empty/missing
    let mut motion_count: usize = file_refs
        .get("Motions")
        .and_then(Value::as_object)
        .map(|obj| {
            obj.values()
                .filter_map(Value::as_array)
                .map(|a| a.len())
                .sum()
        })
        .unwrap_or(0);

    if motion_count == 0 {
        let mut motion_files = Vec::new();
        collect_relative_files(model_dir, model_dir, ".motion3.json", &mut motion_files);
        motion_files.sort();
        if !motion_files.is_empty() {
            let entries: Vec<Value> = motion_files
                .iter()
                .map(|rel| json!({ "File": rel }))
                .collect();
            motion_count = entries.len();
            file_refs.insert("Motions".to_string(), json!({ "TapBody": entries }));
        }
    }

    let normalized_path = model_dir.join("ruriru.model3.json");
    let pretty = serde_json::to_string_pretty(&doc)
        .map_err(|e| format!("Gagal menyusun manifest: {e}"))?;
    fs::write(&normalized_path, pretty)
        .map_err(|e| format!("Gagal menyimpan manifest hasil normalisasi: {e}"))?;

    Ok((normalized_path, expr_count, motion_count))
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("Gagal membuat folder tujuan: {e}"))?;
    let entries = fs::read_dir(src).map_err(|e| format!("Gagal membaca folder sumber: {e}"))?;
    for entry in entries.flatten() {
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if name_str == "Thumbs.db" || name_str == ".DS_Store" || name_str == "__MACOSX" {
            continue;
        }
        let src_path = entry.path();
        let dst_path = dst.join(&name);
        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else if src_path.is_file() {
            fs::copy(&src_path, &dst_path)
                .map_err(|e| format!("Gagal menyalin file {}: {e}", name_str))?;
        }
    }
    Ok(())
}

fn generate_model_id(raw_name: &str) -> String {
    let slug: String = raw_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect::<String>()
        .trim_matches('-')
        .chars()
        .take(24)
        .collect();
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let safe_slug = if slug.is_empty() { "model" } else { &slug };
    format!("custom-{safe_slug}-{ts:x}")
}

fn finalize_imported_model(
    model_id: String,
    display_name: String,
    dest_dir: &Path,
) -> Result<ImportedModelPayload, String> {
    let Some(found_manifest) = find_first_model3_json(dest_dir) else {
        let _ = fs::remove_dir_all(dest_dir);
        return Err(
            "File .model3.json (Cubism 3/4/5) tidak ditemukan di dalam arsip/folder ini."
                .to_string(),
        );
    };

    let (normalized_manifest, expr_count, motion_count) = normalize_manifest(&found_manifest)?;
    let rel_manifest = normalized_manifest
        .strip_prefix(dest_dir)
        .map_err(|e| format!("Gagal menghitung path relatif manifest: {e}"))?;

    let model_url = build_model_protocol_url(&model_id, rel_manifest);
    let subtitle = format!(
        "Uploaded Live2D • {expr_count} Ekspresi • {motion_count} Motion"
    );

    Ok(ImportedModelPayload {
        id: model_id,
        name: display_name,
        subtitle,
        model_url,
        format: "Live2D Cubism 3/4/5 (.moc3)".to_string(),
        expressions_count: expr_count,
        motions_count: motion_count,
    })
}

/// Opens a native OS file picker for a Live2D `.zip` archive, extracts it safely into AppData,
/// auto-detects `.model3.json`, and returns a ready-to-render model profile.
#[tauri::command]
pub async fn import_model_zip(app: AppHandle) -> Result<Option<ImportedModelPayload>, String> {
    let root = custom_models_root(&app)?;

    tauri::async_runtime::spawn_blocking(move || {
        let Some(zip_path) = rfd::FileDialog::new()
            .set_title("Pilih Arsip Model Live2D (.zip)")
            .add_filter("Live2D Model Archive", &["zip"])
            .pick_file()
        else {
            return Ok(None);
        };

        let display_name = zip_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("Custom Model")
            .trim()
            .to_string();
        let model_id = generate_model_id(&display_name);
        const MAX_MODEL_ZIP_BYTES: u64 = 250 * 1024 * 1024;
        const MAX_UNCOMPRESSED_ZIP_BYTES: u64 = 512 * 1024 * 1024;
        const MAX_ZIP_ENTRIES: usize = 4096;

        let zip_size = fs::metadata(&zip_path).map(|m| m.len()).unwrap_or(0);
        if zip_size > MAX_MODEL_ZIP_BYTES {
            return Err("Ukuran arsip ZIP model melebihi batas 250 MB".to_string());
        }

        let dest_dir = root.join(&model_id);
        fs::create_dir_all(&dest_dir)
            .map_err(|e| format!("Gagal membuat folder ekstraksi: {e}"))?;

        let file = fs::File::open(&zip_path)
            .map_err(|e| format!("Gagal membuka file ZIP: {e}"))?;
        let mut archive = zip::ZipArchive::new(file)
            .map_err(|e| format!("File bukan arsip ZIP yang valid: {e}"))?;

        if archive.len() > MAX_ZIP_ENTRIES {
            return Err("Jumlah file di dalam arsip ZIP melebihi batas 4096".to_string());
        }

        let mut total_uncompressed: u64 = 0;
        for i in 0..archive.len() {
            let mut entry = archive
                .by_index(i)
                .map_err(|e| format!("Gagal membaca isi ZIP: {e}"))?;

            let Some(enclosed) = entry.enclosed_name() else {
                continue;
            };
            let path_str = enclosed.to_string_lossy();
            if path_str.contains("__MACOSX") || path_str.ends_with("Thumbs.db") {
                continue;
            }

            let out_path = dest_dir.join(enclosed);
            if entry.is_dir() {
                fs::create_dir_all(&out_path)
                    .map_err(|e| format!("Gagal membuat sub-folder ZIP: {e}"))?;
            } else {
                if let Some(parent) = out_path.parent() {
                    fs::create_dir_all(parent)
                        .map_err(|e| format!("Gagal membuat folder file ZIP: {e}"))?;
                }
                let mut out_file = fs::File::create(&out_path)
                    .map_err(|e| format!("Gagal menulis file hasil ekstrak: {e}"))?;
                let mut buf = Vec::new();
                entry
                    .read_to_end(&mut buf)
                    .map_err(|e| format!("Gagal mengekstrak entry ZIP: {e}"))?;
                total_uncompressed = total_uncompressed.saturating_add(buf.len() as u64);
                if total_uncompressed > MAX_UNCOMPRESSED_ZIP_BYTES {
                    let _ = fs::remove_dir_all(&dest_dir);
                    return Err("Total ukuran file ekstrak ZIP melebihi batas 512 MB".to_string());
                }
                io::Write::write_all(&mut out_file, &buf)
                    .map_err(|e| format!("Gagal menyimpan file ke disk: {e}"))?;
            }
        }

        finalize_imported_model(model_id, display_name, &dest_dir).map(Some)
    })
    .await
    .map_err(|e| format!("Task import ZIP terhenti: {e}"))?
}

/// Opens a native OS folder picker for an already-extracted Live2D model folder
/// (e.g., from `D:\Live2d-model\...`), copies it into AppData, and returns a model profile.
#[tauri::command]
pub async fn import_model_folder(app: AppHandle) -> Result<Option<ImportedModelPayload>, String> {
    let root = custom_models_root(&app)?;

    tauri::async_runtime::spawn_blocking(move || {
        let Some(folder_path) = rfd::FileDialog::new()
            .set_title("Pilih Folder Model Live2D (berisi .model3.json)")
            .pick_folder()
        else {
            return Ok(None);
        };

        if find_first_model3_json(&folder_path).is_none() {
            return Err(
                "Folder yang dipilih tidak berisi file .model3.json (Cubism 3/4/5).".to_string(),
            );
        }

        let display_name = folder_path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("Custom Model")
            .trim()
            .to_string();
        let model_id = generate_model_id(&display_name);
        let dest_dir = root.join(&model_id);

        copy_dir_recursive(&folder_path, &dest_dir)?;
        finalize_imported_model(model_id, display_name, &dest_dir).map(Some)
    })
    .await
    .map_err(|e| format!("Task import folder terhenti: {e}"))?
}

/// Deletes an uploaded custom model directory from AppData.
#[tauri::command]
pub fn delete_custom_model(app: AppHandle, model_id: String) -> Result<(), String> {
    if !model_id
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err("ID model tidak valid".to_string());
    }
    let dir = custom_models_root(&app)?.join(&model_id);
    if dir.exists() {
        fs::remove_dir_all(&dir)
            .map_err(|e| format!("Gagal menghapus folder model dari AppData: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_expected_mime_types() {
        assert_eq!(
            mime_for_path(Path::new("model.model3.json")),
            "application/json; charset=utf-8"
        );
        assert_eq!(mime_for_path(Path::new("tex.png")), "image/png");
        assert_eq!(mime_for_path(Path::new("mesh.moc3")), "application/octet-stream");
    }

    #[test]
    fn builds_protocol_url_with_encoded_segments() {
        let url = build_model_protocol_url("custom-1", Path::new("sub dir/my model.model3.json"));
        assert!(url.contains("custom-1/sub%20dir/my%20model.model3.json"));
    }
}
