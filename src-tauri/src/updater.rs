use reqwest::Client;
use serde_json::Value;

use crate::models::UpdateInfo;

pub fn current_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

fn parse_version_tuple(raw: &str) -> (u64, u64, u64) {
    let cleaned = raw.trim().trim_start_matches('v').trim_start_matches('V');
    let core = cleaned.split('-').next().unwrap_or(cleaned);
    let mut parts = core.split('.');
    let major = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
    let minor = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
    let patch = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
    (major, minor, patch)
}

pub fn is_newer_version(current: &str, candidate: &str) -> bool {
    parse_version_tuple(candidate) > parse_version_tuple(current)
}

pub async fn check_for_updates(feed_url: &str) -> Result<UpdateInfo, String> {
    let url = feed_url.trim();
    if url.is_empty() {
        return Err(
            "Configure a URL de atualizações (GitHub Releases API ou latest.json) em Configurações."
                .to_string(),
        );
    }

    let current = current_version().to_string();
    let http = Client::new();
    let resp = http
        .get(url)
        .header("User-Agent", format!("BugCloud/{current}"))
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("Erro ao verificar atualizações: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Servidor de atualizações respondeu com HTTP {}.",
            resp.status().as_u16()
        ));
    }

    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Resposta inválida do feed de atualizações: {e}"))?;

    // Suporta tanto GitHub Releases API (`tag_name`, `body`, `assets`)
    // quanto formato Tauri/custom `latest.json` (`version`, `notes`, `pub_date`, `url`).
    let is_github = json.get("tag_name").is_some();

    let (latest_raw, notes, published_at, download_url, release_page_url) = if is_github {
        let tag = json["tag_name"].as_str().unwrap_or(&current).to_string();
        let body = json["body"].as_str().unwrap_or("").to_string();
        let pub_date = json["published_at"].as_str().map(String::from);
        let html_url = json["html_url"].as_str().map(String::from);

        let mut exe_url: Option<String> = None;
        let mut msi_url: Option<String> = None;
        if let Some(assets) = json["assets"].as_array() {
            for asset in assets {
                let name = asset["name"].as_str().unwrap_or("").to_lowercase();
                let dl = asset["browser_download_url"].as_str().map(String::from);
                if name.ends_with(".exe") && exe_url.is_none() {
                    exe_url = dl;
                } else if name.ends_with(".msi") && msi_url.is_none() {
                    msi_url = dl;
                }
            }
        }
        (tag, body, pub_date, exe_url.or(msi_url), html_url)
    } else {
        let ver = json["version"].as_str().unwrap_or(&current).to_string();
        let body = json["notes"].as_str().unwrap_or("").to_string();
        let pub_date = json["pub_date"].as_str().map(String::from);
        let direct_url = json["url"].as_str().map(String::from);
        (ver, body, pub_date, direct_url, None)
    };

    let latest_clean = latest_raw
        .trim()
        .trim_start_matches('v')
        .trim_start_matches('V')
        .to_string();
    let has_update = is_newer_version(&current, &latest_clean);

    Ok(UpdateInfo {
        current_version: current,
        latest_version: latest_clean,
        has_update,
        notes,
        published_at,
        download_url,
        release_page_url,
    })
}

pub async fn download_and_launch_installer(
    download_url: &str,
    version: &str,
) -> Result<String, String> {
    let url = download_url.trim();
    if url.is_empty() {
        return Err("URL do instalador não disponível.".to_string());
    }

    let safe_ver: String = version
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '.' || *c == '-' || *c == '_')
        .collect();
    let ext = if url.to_lowercase().contains(".msi") {
        "msi"
    } else {
        "exe"
    };
    let dest = std::env::temp_dir().join(format!("BugCloud_Setup_{safe_ver}.{ext}"));

    let http = Client::new();
    let resp = http
        .get(url)
        .header("User-Agent", format!("BugCloud/{}", current_version()))
        .send()
        .await
        .map_err(|e| format!("Falha ao baixar atualização: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Falha ao baixar instalador (HTTP {}).",
            resp.status().as_u16()
        ));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Erro ao ler instalador baixado: {e}"))?;
    std::fs::write(&dest, bytes)
        .map_err(|e| format!("Falha ao gravar instalador em '{}': {e}", dest.display()))?;

    open::that(&dest).map_err(|e| format!("Falha ao executar instalador: {e}"))?;

    Ok(dest.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_versions_correctly() {
        assert!(is_newer_version("0.1.0", "0.2.0"));
        assert!(is_newer_version("0.1.0", "v0.1.1"));
        assert!(is_newer_version("0.1.0", "1.0.0"));
        assert!(!is_newer_version("0.1.0", "0.1.0"));
        assert!(!is_newer_version("0.2.0", "0.1.9"));
        assert!(!is_newer_version("1.0.0", "v0.9.9"));
    }
}
