use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledAppInfo {
    pub id: String,
    pub name: String,
    pub exec: String,
    pub process_name: String,
    pub platform: String,
}

#[cfg(target_os = "linux")]
fn scan_linux_apps() -> Vec<InstalledAppInfo> {
    use std::collections::HashMap;
    use std::fs;
    use std::path::PathBuf;

    let mut dirs = vec![
        PathBuf::from("/usr/share/applications"),
        PathBuf::from("/usr/local/share/applications"),
        PathBuf::from("/var/lib/flatpak/exports/share/applications"),
    ];
    if let Ok(home) = std::env::var("HOME") {
        dirs.push(PathBuf::from(&home).join(".local/share/applications"));
        dirs.push(PathBuf::from(&home).join(".local/share/flatpak/exports/share/applications"));
    }

    let mut seen: HashMap<String, InstalledAppInfo> = HashMap::new();

    for dir in dirs {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) != Some("desktop") {
                continue;
            }
            let Ok(content) = fs::read_to_string(&path) else {
                continue;
            };
            let mut in_entry = false;
            let mut app_type = String::new();
            let mut name = String::new();
            let mut exec_line = String::new();
            let mut no_display = false;
            let mut hidden = false;

            for raw_line in content.lines() {
                let line = raw_line.trim();
                if line.starts_with('[') {
                    in_entry = line == "[Desktop Entry]";
                    continue;
                }
                if !in_entry || line.is_empty() || line.starts_with('#') {
                    continue;
                }
                let Some((k, v)) = line.split_once('=') else {
                    continue;
                };
                let key = k.trim();
                let val = v.trim();
                match key {
                    "Type" => app_type = val.to_string(),
                    "Name" if name.is_empty() => name = val.to_string(),
                    "Exec" if exec_line.is_empty() => exec_line = val.to_string(),
                    "NoDisplay" if val.eq_ignore_ascii_case("true") => no_display = true,
                    "Hidden" if val.eq_ignore_ascii_case("true") => hidden = true,
                    _ => {}
                }
            }

            if app_type != "Application" || no_display || hidden || name.is_empty() || exec_line.is_empty() {
                continue;
            }

            let id = path
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            if id.is_empty() || seen.contains_key(&id) {
                continue;
            }

            let cleaned_exec: String = exec_line
                .split_whitespace()
                .filter(|tok| !tok.starts_with('%'))
                .collect::<Vec<_>>()
                .join(" ");

            let process_name = cleaned_exec
                .split_whitespace()
                .find(|tok| *tok != "env" && !tok.contains('='))
                .and_then(|bin| PathBuf::from(bin).file_name().map(|s| s.to_string_lossy().to_string()))
                .unwrap_or_else(|| id.clone());

            seen.insert(
                id.clone(),
                InstalledAppInfo {
                    id,
                    name,
                    exec: cleaned_exec,
                    process_name,
                    platform: "linux".to_string(),
                },
            );
        }
    }

    let mut list: Vec<InstalledAppInfo> = seen.into_values().collect();
    list.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    list
}

#[cfg(target_os = "windows")]
fn scan_windows_apps() -> Vec<InstalledAppInfo> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x08000000;
    let ps = r#"[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-StartApps | Sort-Object Name | ForEach-Object { "$($_.AppID)`t$($_.Name)" }"#;
    let output = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", ps])
        .creation_flags(CREATE_NO_WINDOW)
        .output();

    let Ok(out) = output else {
        return Vec::new();
    };
    let text = String::from_utf8_lossy(&out.stdout);
    let mut list = Vec::new();
    for line in text.lines() {
        let Some((id, name)) = line.split_once('\t') else {
            continue;
        };
        let id = id.trim();
        let name = name.trim();
        if id.is_empty() || name.is_empty() {
            continue;
        }
        list.push(InstalledAppInfo {
            id: id.to_string(),
            name: name.to_string(),
            exec: format!("shell:AppsFolder\\{id}"),
            process_name: name.replace(' ', ""),
            platform: "win32".to_string(),
        });
    }
    list
}

#[cfg(target_os = "macos")]
fn scan_macos_apps() -> Vec<InstalledAppInfo> {
    use std::collections::HashMap;
    use std::fs;
    use std::path::PathBuf;

    let mut dirs = vec![PathBuf::from("/Applications")];
    if let Ok(home) = std::env::var("HOME") {
        dirs.push(PathBuf::from(home).join("Applications"));
    }

    let mut seen: HashMap<String, InstalledAppInfo> = HashMap::new();
    for dir in dirs {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) != Some("app") {
                continue;
            }
            let Some(name) = path.file_stem().and_then(|s| s.to_str()) else {
                continue;
            };
            let id = name
                .to_lowercase()
                .chars()
                .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
                .collect::<String>();
            if seen.contains_key(&id) {
                continue;
            }
            seen.insert(
                id.clone(),
                InstalledAppInfo {
                    id,
                    name: name.to_string(),
                    exec: path.to_string_lossy().to_string(),
                    process_name: name.to_string(),
                    platform: "darwin".to_string(),
                },
            );
        }
    }
    let mut list: Vec<InstalledAppInfo> = seen.into_values().collect();
    list.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    list
}

#[tauri::command]
pub fn scan_installed_apps() -> Vec<InstalledAppInfo> {
    #[cfg(target_os = "linux")]
    {
        return scan_linux_apps();
    }
    #[cfg(target_os = "windows")]
    {
        return scan_windows_apps();
    }
    #[cfg(target_os = "macos")]
    {
        return scan_macos_apps();
    }
    #[cfg(not(any(target_os = "linux", target_os = "windows", target_os = "macos")))]
    {
        Vec::new()
    }
}
