use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Component, Path};

use chrono::{DateTime, Utc};
use ignore::WalkBuilder;
use sha2::{Digest, Sha256};

use crate::models::{Project, ProjectStatus};

/// Detecta linguagens/frameworks principais pelos arquivos marcadores na raiz do projeto.
pub fn detect_stacks(project_dir: &Path) -> Vec<String> {
    let mut stacks: Vec<String> = Vec::new();
    let push_unique = |list: &mut Vec<String>, label: &str| {
        if !list.iter().any(|item| item.eq_ignore_ascii_case(label)) {
            list.push(label.to_string());
        }
    };

    if project_dir.join("Cargo.toml").exists() {
        push_unique(&mut stacks, "Rust");
    }
    if project_dir.join("src-tauri").join("tauri.conf.json").exists() {
        push_unique(&mut stacks, "Tauri");
    }

    let pkg_path = project_dir.join("package.json");
    if pkg_path.exists() {
        let raw = fs::read_to_string(&pkg_path).unwrap_or_default().to_lowercase();
        let mut js_specific = false;
        if raw.contains("\"next\"") {
            push_unique(&mut stacks, "Next.js");
            js_specific = true;
        }
        if raw.contains("\"react\"") {
            push_unique(&mut stacks, "React");
            js_specific = true;
        }
        if raw.contains("\"vue\"") {
            push_unique(&mut stacks, "Vue");
            js_specific = true;
        }
        if raw.contains("\"svelte\"") {
            push_unique(&mut stacks, "Svelte");
            js_specific = true;
        }
        if raw.contains("\"@tauri-apps/") {
            push_unique(&mut stacks, "Tauri");
        }
        if raw.contains("\"typescript\"") || project_dir.join("tsconfig.json").exists() {
            push_unique(&mut stacks, "TypeScript");
            js_specific = true;
        }
        if !js_specific || raw.contains("\"express\"") || raw.contains("\"fastify\"") || raw.contains("\"nestjs\"") {
            push_unique(&mut stacks, "Node.js");
        }
    }

    if project_dir.join("pyproject.toml").exists()
        || project_dir.join("requirements.txt").exists()
        || project_dir.join("Pipfile").exists()
    {
        push_unique(&mut stacks, "Python");
    }

    if project_dir.join("go.mod").exists() {
        push_unique(&mut stacks, "Go");
    }

    if project_dir.join("pom.xml").exists()
        || project_dir.join("build.gradle").exists()
        || project_dir.join("build.gradle.kts").exists()
    {
        push_unique(&mut stacks, "Java");
    }

    if project_dir.join("composer.json").exists() {
        push_unique(&mut stacks, "PHP");
    }

    if project_dir.join("pubspec.yaml").exists() {
        push_unique(&mut stacks, "Flutter");
    }

    if let Ok(entries) = fs::read_dir(project_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if name.ends_with(".csproj") || name.ends_with(".sln") {
                push_unique(&mut stacks, "C# / .NET");
                break;
            }
        }
    }

    if stacks.is_empty() {
        push_unique(&mut stacks, "Geral");
    }

    stacks
}

/// Verifica se um nome de arquivo ou pasta (em minúsculas) casa com um padrão
/// simples contendo no máximo um curinga `*` (ex.: `node_modules`, `*.pem`, `.env.*`, `client_secret*.json`).
pub fn matches_simple_glob(name_lower: &str, pattern_lower: &str) -> bool {
    if name_lower == pattern_lower {
        return true;
    }
    if let Some((prefix, suffix)) = pattern_lower.split_once('*') {
        if !suffix.contains('*') {
            return name_lower.len() >= prefix.len() + suffix.len()
                && name_lower.starts_with(prefix)
                && name_lower.ends_with(suffix);
        }
    }
    false
}

/// Verifica se um caminho relativo casa com algum padrão simples de exclusão
/// (nome exato de pasta/arquivo, curingas simples como `*.ext`/`.env.*`/`prefix*suffix`, ou substring de caminho).
pub fn is_ignored_rel_path(rel_path: &Path, patterns: &[String]) -> bool {
    let normalized_patterns: Vec<String> = patterns
        .iter()
        .map(|p| p.trim().trim_matches('/').trim_matches('\\').to_lowercase())
        .filter(|p| !p.is_empty())
        .collect();

    if normalized_patterns.is_empty() {
        return false;
    }

    let rel_str = rel_path.to_string_lossy().replace('\\', "/").to_lowercase();

    for component in rel_path.components() {
        if let Component::Normal(os_name) = component {
            let name = os_name.to_string_lossy().to_lowercase();
            for pat in &normalized_patterns {
                if matches_simple_glob(&name, pat) {
                    return true;
                }
            }
        }
    }

    for pat in &normalized_patterns {
        let pat_slash = pat.replace('\\', "/");
        if pat_slash.contains('/') && (rel_str == pat_slash || rel_str.starts_with(&format!("{pat_slash}/"))) {
            return true;
        }
    }

    false
}

pub fn merge_patterns(global_ignores: &[String], custom_ignores: &[String]) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut merged = Vec::new();
    for p in global_ignores.iter().chain(custom_ignores.iter()) {
        let trimmed = p.trim();
        if trimmed.is_empty() {
            continue;
        }
        let key = trimmed.to_lowercase();
        if seen.insert(key) {
            merged.push(trimmed.to_string());
        }
    }
    merged
}

/// Percorre os arquivos filtrados do projeto e retorna:
/// `(total_bytes, file_count, sha256_fingerprint, latest_mtime_iso)`
pub fn scan_project_metrics(
    project_dir: &Path,
    respect_gitignore: bool,
    global_ignores: &[String],
    custom_ignores: &[String],
) -> (u64, u64, String, Option<String>) {
    let patterns = merge_patterns(global_ignores, custom_ignores);
    let patterns_filter = patterns.clone();

    let walker = WalkBuilder::new(project_dir)
        .hidden(false)
        .git_ignore(respect_gitignore)
        .git_global(false)
        .git_exclude(false)
        .filter_entry(move |entry| {
            if entry.depth() == 0 {
                return true;
            }
            let rel = match entry.path().strip_prefix(entry.path()) {
                _ => entry.path(),
            };
            let _ = rel;
            let name = entry.file_name().to_string_lossy().to_lowercase();
            for pat in &patterns_filter {
                let p = pat.trim().trim_matches('/').trim_matches('\\').to_lowercase();
                if p.is_empty() {
                    continue;
                }
                if name == p {
                    return false;
                }
                if !entry.file_type().map(|t| t.is_dir()).unwrap_or(false) && matches_simple_glob(&name, &p) {
                    return false;
                }
            }
            true
        })
        .build();

    let mut entries: Vec<(String, u64, i64)> = Vec::new();
    let mut total_bytes: u64 = 0;
    let mut latest_secs: Option<i64> = None;

    for result in walker.flatten() {
        let path = result.path();
        if !path.is_file() {
            continue;
        }
        let rel = match path.strip_prefix(project_dir) {
            Ok(r) => r,
            Err(_) => continue,
        };
        if is_ignored_rel_path(rel, &patterns) {
            continue;
        }
        if let Ok(meta) = result.metadata() {
            let len = meta.len();
            let mtime_secs = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_secs() as i64)
                .unwrap_or(0);
            total_bytes = total_bytes.saturating_add(len);
            if latest_secs.map(|l| mtime_secs > l).unwrap_or(true) && mtime_secs > 0 {
                latest_secs = Some(mtime_secs);
            }
            entries.push((rel.to_string_lossy().replace('\\', "/"), len, mtime_secs));
        }
    }

    entries.sort_by(|a, b| a.0.cmp(&b.0));

    let mut hasher = Sha256::new();
    for (rel, len, mtime) in &entries {
        hasher.update(rel.as_bytes());
        hasher.update(b":");
        hasher.update(len.to_le_bytes());
        hasher.update(b":");
        hasher.update(mtime.to_le_bytes());
        hasher.update(b"\n");
    }
    let digest = hasher.finalize();
    let fingerprint = digest.iter().map(|b| format!("{b:02x}")).collect::<String>();

    let latest_iso = latest_secs.and_then(|secs| {
        DateTime::<Utc>::from_timestamp(secs, 0).map(|dt| dt.to_rfc3339())
    });

    (total_bytes, entries.len() as u64, fingerprint, latest_iso)
}

fn stable_project_id(path: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(path.to_lowercase().as_bytes());
    let digest = hasher.finalize();
    digest.iter().take(8).map(|b| format!("{b:02x}")).collect()
}

/// Escaneia subpastas de nível 1 dentro de cada pasta monitorada, preservando metadados do usuário.
pub fn scan_all_folders(
    monitored_folders: &[String],
    existing: &[Project],
    respect_gitignore: bool,
    global_ignores: &[String],
) -> Vec<Project> {
    let existing_by_path: HashMap<String, &Project> = existing
        .iter()
        .map(|p| (p.path.to_lowercase(), p))
        .collect();

    let mut discovered: Vec<Project> = Vec::new();
    let mut seen_paths: HashSet<String> = HashSet::new();

    for root in monitored_folders {
        let root_path = Path::new(root);
        if !root_path.is_dir() {
            continue;
        }
        let entries = match fs::read_dir(root_path) {
            Ok(e) => e,
            Err(_) => continue,
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let name = match path.file_name() {
                Some(n) => n.to_string_lossy().to_string(),
                None => continue,
            };
            if name.starts_with('.') || name.eq_ignore_ascii_case("$RECYCLE.BIN") || name.eq_ignore_ascii_case("System Volume Information") {
                continue;
            }
            let path_str = path.to_string_lossy().to_string();
            let path_key = path_str.to_lowercase();
            if !seen_paths.insert(path_key.clone()) {
                continue;
            }

            let prev = existing_by_path.get(&path_key).copied();
            let custom_ignores = prev.map(|p| p.custom_ignores.clone()).unwrap_or_default();
            let stacks = detect_stacks(&path);
            let (filtered_size_bytes, file_count, _fingerprint, last_modified) =
                scan_project_metrics(&path, respect_gitignore, global_ignores, &custom_ignores);

            let project = if let Some(old) = prev {
                Project {
                    id: old.id.clone(),
                    name,
                    path: path_str,
                    root_folder: root.clone(),
                    stacks,
                    status: old.status.clone(),
                    category: old.category.clone(),
                    tags: old.tags.clone(),
                    notes: old.notes.clone(),
                    custom_ignores,
                    filtered_size_bytes,
                    file_count,
                    last_modified,
                    last_backup_at: old.last_backup_at.clone(),
                    last_fingerprint: old.last_fingerprint.clone(),
                    include_in_schedule: old.include_in_schedule,
                }
            } else {
                Project {
                    id: stable_project_id(&path_str),
                    name,
                    path: path_str,
                    root_folder: root.clone(),
                    stacks,
                    status: ProjectStatus::Ativo,
                    category: String::new(),
                    tags: Vec::new(),
                    notes: String::new(),
                    custom_ignores,
                    filtered_size_bytes,
                    file_count,
                    last_modified,
                    last_backup_at: None,
                    last_fingerprint: None,
                    include_in_schedule: true,
                }
            };

            discovered.push(project);
        }
    }

    discovered.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    discovered
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn make_temp_dir(label: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("bugcloud_test_{}_{}", label, uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn detects_rust_react_tauri_and_python_stacks() {
        let dir = make_temp_dir("stacks");
        fs::write(dir.join("Cargo.toml"), "[package]\nname=\"demo\"\n").unwrap();
        fs::write(
            dir.join("package.json"),
            r#"{"dependencies":{"react":"^18.0.0","@tauri-apps/api":"^2.0.0"},"devDependencies":{"typescript":"^5.0.0"}}"#,
        )
        .unwrap();
        fs::write(dir.join("pyproject.toml"), "[project]\nname=\"demo\"\n").unwrap();

        let stacks = detect_stacks(&dir);
        assert!(stacks.contains(&"Rust".to_string()));
        assert!(stacks.contains(&"React".to_string()));
        assert!(stacks.contains(&"TypeScript".to_string()));
        assert!(stacks.contains(&"Tauri".to_string()));
        assert!(stacks.contains(&"Python".to_string()));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn ignores_heavy_folders_and_tracks_fingerprint_changes() {
        let dir = make_temp_dir("ignore");
        fs::create_dir_all(dir.join("src")).unwrap();
        fs::create_dir_all(dir.join("node_modules").join("pkg")).unwrap();
        fs::create_dir_all(dir.join(".venv").join("lib")).unwrap();

        fs::write(dir.join("src").join("index.ts"), "console.log('hi');").unwrap();
        fs::write(dir.join("node_modules").join("pkg").join("big.js"), vec![b'a'; 10_000]).unwrap();
        fs::write(dir.join(".venv").join("lib").join("heavy.py"), vec![b'b'; 8_000]).unwrap();

        let globals = vec!["node_modules".to_string(), ".venv".to_string()];
        let (bytes1, count1, fp1, _) = scan_project_metrics(&dir, true, &globals, &[]);
        assert_eq!(count1, 1);
        assert_eq!(bytes1, 18);

        // Changing ignored file does NOT alter fingerprint
        fs::write(dir.join("node_modules").join("pkg").join("big.js"), vec![b'x'; 20_000]).unwrap();
        let (bytes2, count2, fp2, _) = scan_project_metrics(&dir, true, &globals, &[]);
        assert_eq!(count2, count1);
        assert_eq!(bytes2, bytes1);
        assert_eq!(fp1, fp2);

        // Changing tracked source file alters fingerprint
        fs::write(dir.join("src").join("index.ts"), "console.log('updated!');").unwrap();
        let (_bytes3, count3, fp3, _) = scan_project_metrics(&dir, true, &globals, &[]);
        assert_eq!(count3, 1);
        assert_ne!(fp1, fp3);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn ignores_env_and_secret_files_by_default() {
        let dir = make_temp_dir("secrets");
        fs::create_dir_all(dir.join("src")).unwrap();
        fs::write(dir.join("src").join("main.rs"), "fn main() {}").unwrap();
        fs::write(dir.join(".env"), "API_KEY=secret").unwrap();
        fs::write(dir.join(".env.local"), "TOKEN=abc").unwrap();
        fs::write(dir.join("prod.key"), "PRIVATE KEY").unwrap();
        fs::write(dir.join("server.pem"), "CERT").unwrap();
        fs::write(dir.join("credentials.json"), "{}").unwrap();
        fs::write(dir.join("client_secret_123.json"), "{}").unwrap();

        let defaults = crate::models::AppSettings::default().global_ignores;
        let (_bytes, count, _fp, _) = scan_project_metrics(&dir, true, &defaults, &[]);
        assert_eq!(count, 1);

        let _ = fs::remove_dir_all(&dir);
    }
}
