use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedFolderInfo {
    pub id: String,
    pub label: String,
    pub path: String,
}

fn slugify_folder_id(label: &str) -> String {
    let mut slug: String = label
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    while slug.contains("--") {
        slug = slug.replace("--", "-");
    }
    let trimmed = slug.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "folder".to_string()
    } else {
        trimmed
    }
}

#[tauri::command]
pub fn pick_allowed_folder() -> Option<PickedFolderInfo> {
    let picked = rfd::FileDialog::new()
        .set_title("Pilih Folder Izin untuk Ruriru")
        .pick_folder()?;

    let canonical = std::fs::canonicalize(&picked).unwrap_or(picked);
    let label = canonical
        .file_name()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("Folder")
        .to_string();

    Some(PickedFolderInfo {
        id: slugify_folder_id(&label),
        label,
        path: canonical.to_string_lossy().to_string(),
    })
}
