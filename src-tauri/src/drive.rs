use std::fs::File;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::Path;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use reqwest::Client;
use serde::Deserialize;
use serde_json::json;

use crate::store::{
    delete_secret, get_secret, set_secret, KEY_ACCESS_TOKEN, KEY_CLIENT_SECRET, KEY_REFRESH_TOKEN,
    KEY_TOKEN_EXPIRY,
};

const CHUNK_SIZE: usize = 2 * 1024 * 1024; // 2 MB

#[derive(Debug, Deserialize)]
struct TokenResponse {
    access_token: String,
    expires_in: Option<u64>,
    refresh_token: Option<String>,
}

#[derive(Debug, Deserialize)]
struct DriveFileList {
    files: Vec<DriveFileItem>,
}

#[derive(Debug, Deserialize)]
pub struct DriveFileItem {
    pub id: String,
    #[allow(dead_code)]
    pub name: String,
    #[allow(dead_code)]
    #[serde(rename = "webViewLink")]
    pub web_view_link: Option<String>,
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn save_token_response(resp: &TokenResponse) -> Result<(), String> {
    set_secret(KEY_ACCESS_TOKEN, &resp.access_token)?;
    let expires_in = resp.expires_in.unwrap_or(3500).saturating_sub(60);
    let expiry = now_unix_secs().saturating_add(expires_in);
    set_secret(KEY_TOKEN_EXPIRY, &expiry.to_string())?;
    if let Some(ref rt) = resp.refresh_token {
        set_secret(KEY_REFRESH_TOKEN, rt)?;
    }
    Ok(())
}

pub fn clear_tokens() {
    delete_secret(KEY_ACCESS_TOKEN);
    delete_secret(KEY_REFRESH_TOKEN);
    delete_secret(KEY_TOKEN_EXPIRY);
}

fn extract_query_param(query: &str, key: &str) -> Option<String> {
    for pair in query.split('&') {
        let mut parts = pair.splitn(2, '=');
        let k = parts.next()?;
        let v = parts.next().unwrap_or("");
        if k == key {
            return urlencoding::decode(v).ok().map(|s| s.into_owned());
        }
    }
    None
}

/// Fluxo OAuth 2.0 Desktop (loopback local 127.0.0.1:0).
/// Retorna o e-mail da conta Google conectada.
pub async fn start_oauth_flow(client_id: &str, client_secret: &str) -> Result<String, String> {
    let client_id = client_id.trim();
    let client_secret = client_secret.trim();
    if client_id.is_empty() || client_secret.is_empty() {
        return Err("Informe o Client ID e o Client Secret antes de conectar.".to_string());
    }

    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Falha ao abrir porta local para OAuth: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Falha ao obter porta local: {e}"))?
        .port();
    let redirect_uri = format!("http://127.0.0.1:{port}/callback");

    let scope = urlencoding::encode("https://www.googleapis.com/auth/drive.file");
    let auth_url = format!(
        "https://accounts.google.com/o/oauth2/v2/auth?client_id={}&redirect_uri={}&response_type=code&scope={}&access_type=offline&prompt=consent",
        urlencoding::encode(client_id),
        urlencoding::encode(&redirect_uri),
        scope
    );

    open::that(&auth_url).map_err(|e| format!("Não foi possível abrir o navegador: {e}"))?;

    // Aguarda callback do navegador em thread bloqueante (timeout de 180s)
    let code = tokio::task::spawn_blocking(move || -> Result<String, String> {
        listener
            .set_nonblocking(false)
            .map_err(|e| format!("Erro no listener OAuth: {e}"))?;

        let (mut stream, _) = listener
            .accept()
            .map_err(|e| format!("Erro ao receber resposta do Google OAuth: {e}"))?;
        let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));

        let mut buffer = [0u8; 4096];
        let n = stream
            .read(&mut buffer)
            .map_err(|e| format!("Erro ao ler callback OAuth: {e}"))?;
        let req = String::from_utf8_lossy(&buffer[..n]);
        let first_line = req.lines().next().unwrap_or("");
        let target = first_line.split_whitespace().nth(1).unwrap_or("");
        let query = target.splitn(2, '?').nth(1).unwrap_or("");

        let error_param = extract_query_param(query, "error");
        let code_param = extract_query_param(query, "code");

        let (status, html_body) = if let Some(ref err) = error_param {
            (
                "400 Bad Request",
                format!(
                    "<html><body style='background:#0B1326;color:#DAE2FD;font-family:sans-serif;padding:48px;text-align:center'><h2>Autenticação cancelada</h2><p>Erro: {err}</p><p>Você pode fechar esta aba e voltar ao BugCloud.</p></body></html>"
                ),
            )
        } else if code_param.is_some() {
            (
                "200 OK",
                "<html><body style='background:#0B1326;color:#DAE2FD;font-family:sans-serif;padding:48px;text-align:center'><h2 style='color:#4EDEA3'>Google Drive conectado ao BugCloud!</h2><p>Autenticação concluída com segurança. Você já pode fechar esta aba e voltar ao aplicativo.</p></body></html>".to_string(),
            )
        } else {
            (
                "400 Bad Request",
                "<html><body style='background:#0B1326;color:#DAE2FD;font-family:sans-serif;padding:48px;text-align:center'><h2>Código de autorização ausente</h2><p>Tente conectar novamente pelo BugCloud.</p></body></html>".to_string(),
            )
        };

        let response = format!(
            "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{html_body}",
            html_body.as_bytes().len()
        );
        let _ = stream.write_all(response.as_bytes());
        let _ = stream.flush();

        if let Some(err) = error_param {
            return Err(format!("Autorização negada pelo Google: {err}"));
        }
        code_param.ok_or_else(|| "Código de autorização não recebido.".to_string())
    })
    .await
    .map_err(|e| format!("Falha interna no fluxo OAuth: {e}"))??;

    let http = Client::new();
    let resp = http
        .post("https://oauth2.googleapis.com/token")
        .form(&[
            ("code", code.as_str()),
            ("client_id", client_id),
            ("client_secret", client_secret),
            ("redirect_uri", redirect_uri.as_str()),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .await
        .map_err(|e| format!("Erro de rede ao trocar token OAuth: {e}"))?;

    if !resp.status().is_success() {
        let txt = resp.text().await.unwrap_or_default();
        return Err(format!("Falha ao obter token do Google: {txt}"));
    }

    let tokens: TokenResponse = resp
        .json()
        .await
        .map_err(|e| format!("Resposta inválida do servidor OAuth: {e}"))?;
    save_token_response(&tokens)?;

    let about_resp = http
        .get("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)")
        .bearer_auth(&tokens.access_token)
        .send()
        .await
        .map_err(|e| format!("Erro ao consultar conta Google Drive: {e}"))?;

    let email = if about_resp.status().is_success() {
        about_resp
            .json::<serde_json::Value>()
            .await
            .ok()
            .and_then(|val| val["user"]["emailAddress"].as_str().map(String::from))
            .unwrap_or_else(|| "conta-google".to_string())
    } else {
        "conta-google".to_string()
    };

    Ok(email)
}

pub async fn get_valid_access_token(client_id: &str) -> Result<String, String> {
    let now = now_unix_secs();
    if let (Some(token), Some(exp_str)) = (get_secret(KEY_ACCESS_TOKEN), get_secret(KEY_TOKEN_EXPIRY)) {
        if let Ok(exp) = exp_str.parse::<u64>() {
            if exp > now {
                return Ok(token);
            }
        }
    }

    let refresh_token = get_secret(KEY_REFRESH_TOKEN)
        .ok_or_else(|| "Google Drive não está conectado. Reconecte nas Configurações.".to_string())?;
    let client_secret = get_secret(KEY_CLIENT_SECRET)
        .ok_or_else(|| "Client Secret ausente no Windows Credential Manager.".to_string())?;

    let http = Client::new();
    let resp = http
        .post("https://oauth2.googleapis.com/token")
        .form(&[
            ("refresh_token", refresh_token.as_str()),
            ("client_id", client_id),
            ("client_secret", client_secret.as_str()),
            ("grant_type", "refresh_token"),
        ])
        .send()
        .await
        .map_err(|e| format!("Erro ao renovar token do Google Drive: {e}"))?;

    if !resp.status().is_success() {
        let txt = resp.text().await.unwrap_or_default();
        return Err(format!("Falha ao renovar sessão do Google Drive: {txt}"));
    }

    let tokens: TokenResponse = resp
        .json()
        .await
        .map_err(|e| format!("Resposta inválida ao renovar token: {e}"))?;
    save_token_response(&tokens)?;
    Ok(tokens.access_token)
}

pub async fn test_connection(client_id: &str) -> Result<String, String> {
    let token = get_valid_access_token(client_id).await?;
    let http = Client::new();
    let resp = http
        .get("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)")
        .bearer_auth(&token)
        .send()
        .await
        .map_err(|e| format!("Erro ao testar conexão com Google Drive: {e}"))?;

    if !resp.status().is_success() {
        let txt = resp.text().await.unwrap_or_default();
        return Err(format!("Google Drive respondeu com erro: {txt}"));
    }
    let val: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("Resposta inválida do Drive: {e}"))?;
    Ok(val["user"]["emailAddress"]
        .as_str()
        .unwrap_or("Conectado")
        .to_string())
}

pub async fn ensure_folder(
    token: &str,
    folder_name: &str,
    parent_id: Option<&str>,
) -> Result<String, String> {
    let http = Client::new();
    let escaped_name = folder_name.replace('\'', "\\'");
    let q = match parent_id {
        Some(pid) => format!(
            "mimeType='application/vnd.google-apps.folder' and name='{escaped_name}' and '{pid}' in parents and trashed=false"
        ),
        None => format!(
            "mimeType='application/vnd.google-apps.folder' and name='{escaped_name}' and 'root' in parents and trashed=false"
        ),
    };

    let list_url = format!(
        "https://www.googleapis.com/drive/v3/files?q={}&fields=files(id,name)&pageSize=5",
        urlencoding::encode(&q)
    );

    let list_resp = http
        .get(&list_url)
        .bearer_auth(token)
        .send()
        .await
        .map_err(|e| format!("Erro ao buscar pasta no Drive: {e}"))?;

    if list_resp.status().is_success() {
        let list: DriveFileList = list_resp
            .json()
            .await
            .map_err(|e| format!("Erro ao ler resposta de pastas: {e}"))?;
        if let Some(first) = list.files.first() {
            return Ok(first.id.clone());
        }
    }

    let mut meta = json!({
        "name": folder_name,
        "mimeType": "application/vnd.google-apps.folder",
    });
    if let Some(pid) = parent_id {
        meta["parents"] = json!([pid]);
    }

    let create_resp = http
        .post("https://www.googleapis.com/drive/v3/files?fields=id")
        .bearer_auth(token)
        .json(&meta)
        .send()
        .await
        .map_err(|e| format!("Erro ao criar pasta no Drive: {e}"))?;

    if !create_resp.status().is_success() {
        let txt = create_resp.text().await.unwrap_or_default();
        return Err(format!("Falha ao criar pasta '{folder_name}' no Drive: {txt}"));
    }

    let created: serde_json::Value = create_resp
        .json()
        .await
        .map_err(|e| format!("Resposta inválida ao criar pasta: {e}"))?;
    created["id"]
        .as_str()
        .map(String::from)
        .ok_or_else(|| "ID da pasta criada não retornado pelo Drive.".to_string())
}

pub async fn upload_resumable<F>(
    token: &str,
    parent_folder_id: &str,
    file_name: &str,
    zip_path: &Path,
    mut on_progress: F,
) -> Result<(String, Option<String>), String>
where
    F: FnMut(u8) + Send,
{
    let total_size = std::fs::metadata(zip_path)
        .map_err(|e| format!("Falha ao ler tamanho do zip: {e}"))?
        .len();
    let http = Client::new();

    let init_meta = json!({
        "name": file_name,
        "parents": [parent_folder_id],
    });

    let init_resp = http
        .post("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink")
        .bearer_auth(token)
        .header("X-Upload-Content-Type", "application/zip")
        .header("X-Upload-Content-Length", total_size.to_string())
        .json(&init_meta)
        .send()
        .await
        .map_err(|e| format!("Falha ao iniciar upload resumível no Drive: {e}"))?;

    if !init_resp.status().is_success() {
        let txt = init_resp.text().await.unwrap_or_default();
        return Err(format!("Drive recusou início do upload: {txt}"));
    }

    let session_uri = init_resp
        .headers()
        .get("location")
        .and_then(|v| v.to_str().ok())
        .map(String::from)
        .ok_or_else(|| "Drive não retornou URI da sessão de upload.".to_string())?;

    let mut file = File::open(zip_path).map_err(|e| format!("Falha ao abrir zip: {e}"))?;
    let mut offset: u64 = 0;
    let mut buf = vec![0u8; CHUNK_SIZE];

    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| format!("Erro ao ler zip para upload: {e}"))?;
        if n == 0 {
            break;
        }
        let end = offset + (n as u64) - 1;
        let range = format!("bytes {offset}-{end}/{total_size}");
        let chunk = buf[..n].to_vec();

        let chunk_resp = http
            .put(&session_uri)
            .header("Content-Range", range)
            .header("Content-Type", "application/zip")
            .body(chunk)
            .send()
            .await
            .map_err(|e| format!("Erro durante upload do chunk para o Drive: {e}"))?;

        let status = chunk_resp.status().as_u16();
        offset += n as u64;
        let pct = if total_size > 0 {
            ((offset * 100) / total_size).min(100) as u8
        } else {
            100
        };
        on_progress(pct);

        if status == 200 || status == 201 {
            let val: serde_json::Value = chunk_resp
                .json()
                .await
                .map_err(|e| format!("Resposta final de upload inválida: {e}"))?;
            let id = val["id"]
                .as_str()
                .ok_or_else(|| "ID do arquivo enviado não retornado.".to_string())?
                .to_string();
            let link = val["webViewLink"].as_str().map(String::from);
            return Ok((id, link));
        } else if status != 308 {
            let txt = chunk_resp.text().await.unwrap_or_default();
            return Err(format!("Falha no upload (HTTP {status}): {txt}"));
        }
    }

    Err("Upload terminou sem confirmação final do Google Drive.".to_string())
}

pub async fn enforce_retention(
    token: &str,
    parent_folder_id: &str,
    max_versions: usize,
) -> Result<(), String> {
    if max_versions == 0 {
        return Ok(());
    }
    let http = Client::new();
    let q = format!("'{parent_folder_id}' in parents and mimeType='application/zip' and trashed=false");
    let url = format!(
        "https://www.googleapis.com/drive/v3/files?q={}&orderBy=createdTime%20desc&fields=files(id,name,webViewLink)&pageSize=100",
        urlencoding::encode(&q)
    );
    let resp = http
        .get(&url)
        .bearer_auth(token)
        .send()
        .await
        .map_err(|e| format!("Erro ao listar versões antigas: {e}"))?;

    if !resp.status().is_success() {
        return Ok(());
    }
    let list: DriveFileList = resp
        .json()
        .await
        .map_err(|e| format!("Resposta inválida na retenção: {e}"))?;

    for item in list.files.into_iter().skip(max_versions) {
        let _ = delete_file(token, &item.id).await;
    }
    Ok(())
}

pub async fn download_file(token: &str, file_id: &str, dest_path: &Path) -> Result<(), String> {
    let http = Client::new();
    let url = format!("https://www.googleapis.com/drive/v3/files/{file_id}?alt=media");
    let resp = http
        .get(&url)
        .bearer_auth(token)
        .send()
        .await
        .map_err(|e| format!("Erro ao baixar backup do Google Drive: {e}"))?;

    if !resp.status().is_success() {
        let txt = resp.text().await.unwrap_or_default();
        return Err(format!("Falha ao baixar arquivo do Drive: {txt}"));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Erro ao ler bytes do download: {e}"))?;
    std::fs::write(dest_path, bytes)
        .map_err(|e| format!("Falha ao salvar arquivo baixado: {e}"))?;
    Ok(())
}

pub async fn delete_file(token: &str, file_id: &str) -> Result<(), String> {
    let http = Client::new();
    let url = format!("https://www.googleapis.com/drive/v3/files/{file_id}");
    let resp = http
        .delete(&url)
        .bearer_auth(token)
        .send()
        .await
        .map_err(|e| format!("Erro ao excluir arquivo no Google Drive: {e}"))?;

    if !resp.status().is_success() && resp.status().as_u16() != 404 {
        let txt = resp.text().await.unwrap_or_default();
        return Err(format!("Falha ao excluir arquivo no Drive: {txt}"));
    }
    Ok(())
}
