//! The user's settings, kept as JSON in the app's configuration folder.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// "system", or the id of a theme in themes.json.
    pub theme: String,
    /// "system", "en" or "tr".
    pub language: String,
    /// Show a Windows notification when an app reaches the internet for the first time in a run.
    pub notify_new_apps: bool,
    /// Save the firewall policy before the first change of each day.
    pub daily_backup: bool,
    /// "bytes" (MB/s) or "bits" (Mbit/s).
    pub rate_unit: String,
    /// Percent: one of INTERFACE_SIZES.
    pub interface_size: u32,
    /// The toolbar is the title bar; off, Windows draws its own above it.
    pub own_title_bar: bool,
    /// Start maximized; off, with the size and place the window had last.
    pub fill_screen: bool,
    /// Ask github.com for a newer version at the start.
    pub check_updates: bool,
    /// The card with the first tips was closed.
    pub tips_seen: bool,
}

pub const INTERFACE_SIZES: [u32; 5] = [90, 100, 110, 125, 150];

/// The themes the window uses, for their ids and the ground Windows paints before the first frame.
pub struct Theme {
    pub id: String,
    pub dark: bool,
    pub ground: [u8; 3],
}

pub fn themes() -> &'static [Theme] {
    static THEMES: std::sync::OnceLock<Vec<Theme>> = std::sync::OnceLock::new();
    THEMES.get_or_init(|| {
        let list: Vec<serde_json::Value> =
            serde_json::from_str(include_str!("../../src/styles/themes.json")).expect("themes.json");
        list.iter()
            .filter_map(|t| {
                let hex = u32::from_str_radix(t["colors"]["bg"].as_str()?.strip_prefix('#')?, 16).ok()?;
                let [_, r, g, b] = hex.to_be_bytes();
                Some(Theme {
                    id: t["id"].as_str()?.to_string(),
                    dark: t["dark"].as_bool()?,
                    ground: [r, g, b],
                })
            })
            .collect()
    })
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "system".into(),
            language: "system".into(),
            notify_new_apps: true,
            daily_backup: true,
            rate_unit: "bytes".into(),
            interface_size: 100,
            own_title_bar: true,
            fill_screen: true,
            check_updates: true,
            tips_seen: false,
        }
    }
}

impl Settings {
    /// Settings from the window, with unknown values set back to their defaults.
    pub fn sanitized(mut self) -> Self {
        let defaults = Self::default();
        // The two themes of 0.2 are now two of many.
        match self.theme.as_str() {
            "dark" => self.theme = "bugra".into(),
            "light" => self.theme = "bugra-light".into(),
            "system" => {}
            id if themes().iter().any(|t| t.id == id) => {}
            _ => self.theme = defaults.theme,
        }
        if !INTERFACE_SIZES.contains(&self.interface_size) {
            self.interface_size = defaults.interface_size;
        }
        if !["system", "en", "tr"].contains(&self.language.as_str()) {
            self.language = defaults.language;
        }
        if !["bytes", "bits"].contains(&self.rate_unit.as_str()) {
            self.rate_unit = defaults.rate_unit;
        }
        self
    }

    /// The ground of the chosen theme.
    pub fn ground(&self, system_dark: bool) -> [u8; 3] {
        let id = match self.theme.as_str() {
            "system" if system_dark => "bugra",
            "system" => "bugra-light",
            id => id,
        };
        themes()
            .iter()
            .find(|t| t.id == id)
            .map(|t| t.ground)
            .unwrap_or_default()
    }

    /// Whether the chosen theme is dark; None follows Windows.
    pub fn dark(&self) -> Option<bool> {
        themes().iter().find(|t| t.id == self.theme).map(|t| t.dark)
    }
}

pub struct Store {
    file: Option<PathBuf>,
    pub settings: Settings,
}

impl Store {
    pub fn open(config_dir: Option<PathBuf>) -> Self {
        let file = config_dir.map(|d| d.join("settings.json"));
        let settings = file
            .as_ref()
            .and_then(|f| std::fs::read_to_string(f).ok())
            .and_then(|text| serde_json::from_str::<Settings>(&text).ok())
            .map(Settings::sanitized)
            .unwrap_or_default();
        Self { file, settings }
    }

    pub fn save(&mut self, settings: Settings) -> Result<(), String> {
        let settings = settings.sanitized();
        if let Some(file) = &self.file {
            if let Some(dir) = file.parent() {
                std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
            }
            let text = serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?;
            std::fs::write(file, text).map_err(|e| e.to_string())?;
        }
        self.settings = settings;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unknown_values_fall_back_to_defaults() {
        let s = Settings {
            theme: "neon".into(),
            language: "fr".into(),
            rate_unit: "furlongs".into(),
            interface_size: 400,
            ..Settings::default()
        }
        .sanitized();
        assert_eq!(s.theme, "system");
        assert_eq!(s.language, "system");
        assert_eq!(s.rate_unit, "bytes");
        assert_eq!(s.interface_size, 100);
    }

    #[test]
    fn every_theme_has_an_id_and_a_ground() {
        assert_eq!(themes().len(), 33);
        let with = |theme: &str| {
            Settings {
                theme: theme.into(),
                ..Settings::default()
            }
            .sanitized()
        };
        assert_eq!(with("nord").theme, "nord");
        assert_eq!(with("light").theme, "bugra-light", "the theme of 0.2 carries over");
        assert_eq!(with("bugra").ground(false), [0x13, 0x11, 0x10]);
        assert_eq!(with("system").ground(false), [0xf6, 0xf3, 0xee]);
        assert_eq!((with("system").dark(), with("paper").dark()), (None, Some(false)));
    }

    #[test]
    fn settings_survive_a_restart_and_missing_fields_take_defaults() {
        let dir = std::env::temp_dir().join(format!("netswitch-settings-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let mut store = Store::open(Some(dir.clone()));
        assert_eq!(store.settings, Settings::default());
        store
            .save(Settings {
                theme: "light".into(),
                notify_new_apps: false,
                ..Settings::default()
            })
            .unwrap();
        let again = Store::open(Some(dir.clone()));
        assert_eq!(again.settings.theme, "bugra-light");
        assert!(!again.settings.notify_new_apps);

        std::fs::write(dir.join("settings.json"), r#"{"theme":"dark"}"#).unwrap();
        let partial = Store::open(Some(dir.clone()));
        assert_eq!(partial.settings.theme, "bugra");
        assert!(partial.settings.daily_backup, "a missing field takes its default");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
