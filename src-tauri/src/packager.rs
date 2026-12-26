use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Component, Path, PathBuf};

use ignore::WalkBuilder;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::models::CompressionLevel;
use crate::scanner::{is_ignored_rel_path, matches_simple_glob, merge_patterns};

pub fn create_project_zip<F>(
    project_dir: &Path,
    respect_gitignore: bool,
    global_ignores: &[String],
    custom_ignores: &[String],
    compression: &CompressionLevel,
    mut on_progress: F,
) -> Result<(PathBuf, u64), String>
where
    F: FnMut(u8),
{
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

    let mut files: Vec<PathBuf> = Vec::new();
    for result in walker.flatten() {
        let path = result.path();
        if !path.is_file() {
            continue;
        }
        let rel = match path.strip_prefix(project_dir) {
            Ok(r) => r,
            Err(_) => continue,
        };
        if !is_ignored_rel_path(rel, &patterns) {
            files.push(path.to_path_buf());
        }
    }

    let zip_path = std::env::temp_dir().join(format!("bugcloud_{}.zip", uuid::Uuid::new_v4()));
    let zip_file = File::create(&zip_path)
        .map_err(|e| format!("Falha ao criar arquivo zip temporário: {e}"))?;
    let mut zip = ZipWriter::new(zip_file);

    let level = match compression {
        CompressionLevel::Fast => 1,
        CompressionLevel::Balanced => 6,
        CompressionLevel::Max => 9,
    };
    let options = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .compression_level(Some(level));

    let total = files.len().max(1);
    let mut buf = [0u8; 64 * 1024];

    for (idx, file_path) in files.iter().enumerate() {
        let rel = file_path
            .strip_prefix(project_dir)
            .map_err(|e| format!("Caminho inválido ao compactar: {e}"))?;
        let zip_entry_name = rel.to_string_lossy().replace('\\', "/");

        zip.start_file(zip_entry_name, options)
            .map_err(|e| format!("Falha ao adicionar arquivo ao zip: {e}"))?;

        let mut src = File::open(file_path)
            .map_err(|e| format!("Falha ao ler '{}': {e}", file_path.display()))?;
        loop {
            let n = src
                .read(&mut buf)
                .map_err(|e| format!("Erro de leitura em '{}': {e}", file_path.display()))?;
            if n == 0 {
                break;
            }
            zip.write_all(&buf[..n])
                .map_err(|e| format!("Erro ao gravar dados no zip: {e}"))?;
        }

        let pct = (((idx + 1) * 100) / total) as u8;
        on_progress(pct);
    }

    zip.finish()
        .map_err(|e| format!("Falha ao finalizar arquivo zip: {e}"))?;

    let zip_size = fs::metadata(&zip_path).map(|m| m.len()).unwrap_or(0);
    Ok((zip_path, zip_size))
}

pub fn extract_zip_to_dir(zip_path: &Path, target_dir: &Path) -> Result<(), String> {
    fs::create_dir_all(target_dir)
        .map_err(|e| format!("Falha ao criar pasta de destino: {e}"))?;
    let file = File::open(zip_path)
        .map_err(|e| format!("Falha ao abrir backup zip: {e}"))?;
    let mut archive = ZipArchive::new(file)
        .map_err(|e| format!("Arquivo zip inválido ou corrompido: {e}"))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("Falha ao ler entrada do zip: {e}"))?;

        let enclosed = match entry.enclosed_name() {
            Some(path) => path.to_path_buf(),
            None => continue,
        };

        // Zip-slip protection
        if enclosed.components().any(|c| matches!(c, Component::ParentDir | Component::RootDir | Component::Prefix(_))) {
            continue;
        }

        let out_path = target_dir.join(&enclosed);
        if entry.is_dir() {
            fs::create_dir_all(&out_path)
                .map_err(|e| format!("Falha ao criar diretório '{}': {e}", out_path.display()))?;
        } else {
            if let Some(parent) = out_path.parent() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("Falha ao criar diretório pai '{}': {e}", parent.display()))?;
            }
            let mut outfile = File::create(&out_path)
                .map_err(|e| format!("Falha ao criar arquivo '{}': {e}", out_path.display()))?;
            io::copy(&mut entry, &mut outfile)
                .map_err(|e| format!("Falha ao extrair '{}': {e}", out_path.display()))?;
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_and_extracts_filtered_zip() {
        let base = std::env::temp_dir().join(format!("bugcloud_zip_test_{}", uuid::Uuid::new_v4()));
        let src = base.join("src_proj");
        let dst = base.join("restored");
        fs::create_dir_all(src.join("app")).unwrap();
        fs::create_dir_all(src.join("node_modules")).unwrap();

        fs::write(src.join("app").join("main.rs"), "fn main() {}").unwrap();
        fs::write(src.join("node_modules").join("trash.js"), "ignored").unwrap();

        let globals = vec!["node_modules".to_string()];
        let mut last_pct = 0;
        let (zip_path, size) = create_project_zip(
            &src,
            true,
            &globals,
            &[],
            &CompressionLevel::Balanced,
            |p| last_pct = p,
        )
        .unwrap();

        assert!(size > 0);
        assert_eq!(last_pct, 100);

        extract_zip_to_dir(&zip_path, &dst).unwrap();
        assert!(dst.join("app").join("main.rs").exists());
        assert!(!dst.join("node_modules").exists());

        let _ = fs::remove_file(&zip_path);
        let _ = fs::remove_dir_all(&base);
    }
}
