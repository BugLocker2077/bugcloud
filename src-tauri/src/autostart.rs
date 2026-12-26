#[cfg(target_os = "windows")]
use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};
#[cfg(target_os = "windows")]
use winreg::RegKey;

#[cfg(target_os = "windows")]
const RUN_KEY_PATH: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
#[cfg(target_os = "windows")]
const APP_VALUE_NAME: &str = "BugCloud";

pub fn set_windows_autostart(enabled: bool) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let key = hkcu
            .open_subkey_with_flags(RUN_KEY_PATH, KEY_WRITE)
            .map_err(|e| format!("Falha ao abrir registro de inicialização do Windows: {e}"))?;

        if enabled {
            let exe_path = std::env::current_exe()
                .map_err(|e| format!("Falha ao localizar executável atual: {e}"))?;
            let value = format!("\"{}\"", exe_path.to_string_lossy());
            key.set_value(APP_VALUE_NAME, &value)
                .map_err(|e| format!("Falha ao ativar inicialização com o Windows: {e}"))?;
        } else {
            match key.delete_value(APP_VALUE_NAME) {
                Ok(_) => {}
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
                Err(e) => {
                    return Err(format!("Falha ao desativar inicialização com o Windows: {e}"));
                }
            }
        }
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = enabled;
        Ok(())
    }
}

pub fn is_windows_autostart_enabled() -> bool {
    #[cfg(target_os = "windows")]
    {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok(key) = hkcu.open_subkey_with_flags(RUN_KEY_PATH, KEY_READ) {
            return key.get_value::<String, _>(APP_VALUE_NAME).is_ok();
        }
        false
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}
