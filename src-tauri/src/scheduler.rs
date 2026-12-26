use std::time::Duration;

use chrono::{Datelike, Local, Timelike};
use tauri::{AppHandle, Manager};
use tauri_plugin_notification::NotificationExt;

use crate::commands::{run_backup_all_internal, AppState};
use crate::models::ScheduleFrequency;

pub fn spawn_scheduler(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut last_triggered_key: Option<String> = None;

        loop {
            tokio::time::sleep(Duration::from_secs(30)).await;

            let (should_run, notify, trigger_key) = {
                let state = app.state::<AppState>();
                let store = match state.store.lock() {
                    Ok(s) => s,
                    Err(_) => continue,
                };
                if !store.schedule.enabled || !store.drive_account.connected {
                    continue;
                }

                let now = Local::now();
                let mut parts = store.schedule.time_hhmm.split(':');
                let target_hour: u32 = parts.next().and_then(|s| s.parse().ok()).unwrap_or(22);
                let target_min: u32 = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);

                match store.schedule.frequency {
                    ScheduleFrequency::Daily => {
                        let key = format!("daily-{}-{:02}-{:02}", now.format("%Y-%m-%d"), target_hour, target_min);
                        let due = now.hour() == target_hour && now.minute() == target_min;
                        (due && last_triggered_key.as_deref() != Some(key.as_str()), store.schedule.notify_on_complete, key)
                    }
                    ScheduleFrequency::Weekly => {
                        let wd = now.weekday().num_days_from_sunday() as u8;
                        let key = format!("weekly-{}-{:02}-{:02}", now.format("%Y-%m-%d"), target_hour, target_min);
                        let due = wd == store.schedule.weekday && now.hour() == target_hour && now.minute() == target_min;
                        (due && last_triggered_key.as_deref() != Some(key.as_str()), store.schedule.notify_on_complete, key)
                    }
                    ScheduleFrequency::IntervalHours => {
                        let hours = store.schedule.interval_hours.max(1) as i64;
                        let due = match store.schedule.last_run_at.as_deref() {
                            Some(iso) => chrono::DateTime::parse_from_rfc3339(iso)
                                .map(|dt| (now.with_timezone(&chrono::Utc) - dt.with_timezone(&chrono::Utc)).num_hours() >= hours)
                                .unwrap_or(true),
                            None => true,
                        };
                        let key = format!("interval-{}", now.format("%Y-%m-%d-%H-%M"));
                        (due, store.schedule.notify_on_complete, key)
                    }
                }
            };

            if should_run {
                last_triggered_key = Some(trigger_key);
                let result = run_backup_all_internal(&app, true).await;
                if notify {
                    let body = match result {
                        Ok(records) => format!("{} projeto(s) processado(s) pelo backup agendado.", records.len()),
                        Err(e) => format!("Erro no backup agendado: {e}"),
                    };
                    let _ = app
                        .notification()
                        .builder()
                        .title("BugCloud")
                        .body(body)
                        .show();
                }
            }
        }
    });
}
