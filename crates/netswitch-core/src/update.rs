//! What the in-app update decides without touching the network or the system: which release is
//! newer, which of its files fits this copy, what is new in it, and whether a file is the right one.

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::{Path, PathBuf};

/// A version compared as numbers: 0.4.10 is newer than 0.4.9.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Version(pub [u64; 3]);

impl Version {
    pub fn parse(text: &str) -> Option<Self> {
        let mut parts = text.trim().trim_start_matches('v').split('.');
        let mut out = [0; 3];
        for slot in &mut out {
            let part = parts.next()?;
            if part.is_empty() || !part.bytes().all(|b| b.is_ascii_digit()) {
                return None;
            }
            *slot = part.parse().ok()?;
        }
        parts.next().is_none().then_some(Self(out))
    }
}

impl std::fmt::Display for Version {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}.{}.{}", self.0[0], self.0[1], self.0[2])
    }
}

/// How this copy got here, which decides the file that updates it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Copy {
    /// Put there by the MSI, which also leaves LICENSE.txt beside the program.
    Installed,
    /// One exe, anywhere.
    Portable,
}

impl Copy {
    pub fn of(exe: &Path) -> Self {
        if exe.with_file_name("LICENSE.txt").exists() {
            Self::Installed
        } else {
            Self::Portable
        }
    }

    /// The fixed file names of a release.
    pub fn file_name(self, version: Version) -> String {
        match self {
            Self::Installed => format!("netSwitch-{version}-x64.msi"),
            Self::Portable => format!("netSwitch-{version}.exe"),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Release {
    pub version: Version,
    pub tag: String,
    /// YYYY-MM-DD
    pub date: String,
    pub file_name: String,
    pub url: String,
    pub size: u64,
    /// Lowercase hex, as GitHub computed it.
    pub sha256: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ReleaseError {
    /// The answer is not a release.
    Unreadable,
    /// The release has no file for this copy, or one that cannot be checked.
    NoFile,
}

/// Reads GitHub's answer about the latest release. `trusted` is the start every download address
/// must have: the repository's own releases.
pub fn read_release(json: &str, copy: Copy, trusted: &str) -> Result<Release, ReleaseError> {
    let root: serde_json::Value = serde_json::from_str(json).map_err(|_| ReleaseError::Unreadable)?;
    let text = |v: &serde_json::Value, key: &str| v[key].as_str().map(str::to_string);
    let tag = text(&root, "tag_name").ok_or(ReleaseError::Unreadable)?;
    let version = Version::parse(&tag).ok_or(ReleaseError::Unreadable)?;
    let date = text(&root, "published_at")
        .unwrap_or_default()
        .chars()
        .take(10)
        .collect();
    let file_name = copy.file_name(version);
    let asset = root["assets"]
        .as_array()
        .and_then(|list| list.iter().find(|a| a["name"].as_str() == Some(&file_name)))
        .ok_or(ReleaseError::NoFile)?;
    let url = text(asset, "browser_download_url")
        .filter(|u| u.starts_with(trusted))
        .ok_or(ReleaseError::NoFile)?;
    let sha256 = text(asset, "digest")
        .and_then(|d| d.strip_prefix("sha256:").map(str::to_ascii_lowercase))
        .filter(|h| h.len() == 64 && h.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or(ReleaseError::NoFile)?;
    let size = asset["size"].as_u64().filter(|s| *s > 0).ok_or(ReleaseError::NoFile)?;
    Ok(Release {
        version,
        tag,
        date,
        file_name,
        url,
        size,
        sha256,
    })
}

/// A heading of the changelog ("Added") and its lines.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
pub struct News {
    pub title: String,
    pub items: Vec<String>,
}

/// Everything newer than `running` up to `newest`, from a CHANGELOG.md with `## [X.Y.Z] - date`
/// headings. Groups with the same heading are joined.
pub fn news(changelog: &str, running: Version, newest: Version) -> Vec<News> {
    let mut out: Vec<News> = Vec::new();
    let mut wanted = false;
    let mut group = String::new();
    let mut in_item = false;
    for line in changelog.lines() {
        if let Some(rest) = line.strip_prefix("## ") {
            let name = rest
                .trim_start_matches('[')
                .split([']', ' '])
                .next()
                .unwrap_or_default();
            wanted = Version::parse(name).is_some_and(|v| v > running && v <= newest);
            group.clear();
            in_item = false;
        } else if !wanted {
            continue;
        } else if let Some(title) = line.strip_prefix("### ") {
            group = title.trim().to_string();
            in_item = false;
        } else if let Some(item) = line.strip_prefix("- ") {
            let index = out.iter().position(|n| n.title == group).unwrap_or_else(|| {
                out.push(News {
                    title: group.clone(),
                    items: Vec::new(),
                });
                out.len() - 1
            });
            out[index].items.push(item.trim().to_string());
            in_item = true;
        } else if in_item && line.starts_with("  ") {
            if let Some(last) = out
                .iter_mut()
                .find(|n| n.title == group)
                .and_then(|n| n.items.last_mut())
            {
                last.push(' ');
                last.push_str(line.trim());
            }
        } else {
            in_item = false;
        }
    }
    out
}

pub fn sha256_hex(mut from: impl Read) -> std::io::Result<String> {
    let mut hasher = Sha256::new();
    let mut buffer = vec![0; 64 * 1024];
    loop {
        let n = from.read(&mut buffer)?;
        if n == 0 {
            break;
        }
        hasher.update(&buffer[..n]);
    }
    Ok(hasher.finalize().iter().map(|b| format!("{b:02x}")).collect())
}

/// A file that was checked and stays that way: on Windows nothing can write to it or replace it
/// while this is held, so what runs is what was checked.
pub struct Checked {
    _file: std::fs::File,
}

/// Opens a file and compares its SHA-256. `Ok(None)` means the file is not the expected one.
pub fn check_file(path: &Path, sha256: &str) -> std::io::Result<Option<Checked>> {
    let mut options = std::fs::OpenOptions::new();
    options.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        const FILE_SHARE_READ: u32 = 1;
        options.share_mode(FILE_SHARE_READ);
    }
    let file = options.open(path)?;
    let same = sha256_hex(&file)?.eq_ignore_ascii_case(sha256);
    Ok(same.then_some(Checked { _file: file }))
}

/// Puts the new exe in the place of the running one, which Windows lets be renamed. The old one
/// stays beside it as `netSwitch-<old version>.exe`. Returns the program to start. When a step
/// fails, the old program is back in its place.
pub fn swap_portable(exe: &Path, new: &Path, old: Version, next: Version) -> std::io::Result<PathBuf> {
    let kept = exe.with_file_name(format!("netSwitch-{old}.exe"));
    let same_name = exe
        .file_name()
        .zip(kept.file_name())
        .is_some_and(|(a, b)| a.eq_ignore_ascii_case(b));
    // A copy already named after its version keeps its name, and the new one gets its own.
    let target = if same_name {
        exe.with_file_name(format!("netSwitch-{next}.exe"))
    } else {
        let _ = std::fs::remove_file(&kept);
        std::fs::rename(exe, &kept)?;
        exe.to_path_buf()
    };
    if let Err(e) = std::fs::copy(new, &target) {
        let _ = std::fs::remove_file(&target);
        if !same_name {
            std::fs::rename(&kept, exe)?;
        }
        return Err(e);
    }
    Ok(target)
}

#[cfg(test)]
mod tests {
    use super::*;

    const TRUSTED: &str = "https://github.com/bugragungoz/netswitch/releases/download/";

    fn v(text: &str) -> Version {
        Version::parse(text).unwrap()
    }

    #[test]
    fn versions_compare_as_numbers() {
        assert!(v("0.4.10") > v("v0.4.9"));
        assert!(v("1.0.0") > v("0.99.99"));
        for bad in ["", "1.2", "1.2.3.4", "1.2.x", "1.2.3-beta", "1..3", "+1.2.3"] {
            assert_eq!(Version::parse(bad), None, "{bad}");
        }
    }

    fn answer(name: &str, url: &str, digest: &str) -> String {
        format!(
            r#"{{"tag_name":"v0.4.0","published_at":"2027-01-10T09:00:00Z","assets":[
              {{"name":"other.zip","browser_download_url":"{TRUSTED}x","digest":"sha256:{0}","size":1}},
              {{"name":"{name}","browser_download_url":"{url}","digest":"{digest}","size":42}}]}}"#,
            "0".repeat(64)
        )
    }

    #[test]
    fn a_release_gives_the_file_for_this_copy() {
        let digest = format!("sha256:{}", "AB".repeat(32));
        let msi = answer("netSwitch-0.4.0-x64.msi", &format!("{TRUSTED}v0.4.0/a.msi"), &digest);
        let found = read_release(&msi, Copy::Installed, TRUSTED).unwrap();
        assert_eq!(
            (found.version, found.date.as_str(), found.size),
            (v("0.4.0"), "2027-01-10", 42)
        );
        assert_eq!(found.sha256, "ab".repeat(32));
        assert_eq!(read_release(&msi, Copy::Portable, TRUSTED), Err(ReleaseError::NoFile));
    }

    #[test]
    fn a_file_from_elsewhere_or_without_a_digest_is_refused() {
        let digest = format!("sha256:{}", "ab".repeat(32));
        for (url, digest) in [
            ("https://example.com/a.exe".to_string(), digest.clone()),
            (
                "http://github.com/bugragungoz/netswitch/releases/download/a.exe".into(),
                digest,
            ),
            (format!("{TRUSTED}a.exe"), "md5:00".into()),
            (format!("{TRUSTED}a.exe"), "sha256:zz".into()),
        ] {
            let json = answer("netSwitch-0.4.0.exe", &url, &digest);
            assert_eq!(
                read_release(&json, Copy::Portable, TRUSTED),
                Err(ReleaseError::NoFile),
                "{url}"
            );
        }
        assert_eq!(
            read_release("<html>", Copy::Portable, TRUSTED),
            Err(ReleaseError::Unreadable)
        );
        assert_eq!(
            read_release("{}", Copy::Portable, TRUSTED),
            Err(ReleaseError::Unreadable)
        );
    }

    #[test]
    fn news_covers_every_version_since_the_running_one() {
        let log = "# Changelog\n\n## [0.4.0] - 2027-01-10\n\n### Added\n\n- One\n  goes on.\n\n### Fixed\n\n- Two\n\n\
                   ## [0.3.1] - 2027-01-02\n\n### Fixed\n\n- Three\n\n## [0.3.0] - 2026-12-24\n\n- Old\n";
        let got = news(log, v("0.3.0"), v("0.4.0"));
        assert_eq!(
            got,
            vec![
                News {
                    title: "Added".into(),
                    items: vec!["One goes on.".into()]
                },
                News {
                    title: "Fixed".into(),
                    items: vec!["Two".into(), "Three".into()]
                },
            ]
        );
        assert!(news(log, v("0.4.0"), v("0.4.0")).is_empty());
    }

    fn folder(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("netswitch-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn a_changed_file_does_not_pass_the_check() {
        let dir = folder("check");
        let file = dir.join("a");
        std::fs::write(&file, "abc").unwrap();
        let abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        assert!(check_file(&file, abc).unwrap().is_some());
        std::fs::write(&file, "abd").unwrap();
        assert!(check_file(&file, abc).unwrap().is_none());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn the_new_exe_takes_the_place_of_the_old_one() {
        let dir = folder("swap");
        let (exe, new) = (dir.join("netSwitch.exe"), dir.join("new.part"));
        std::fs::write(&exe, "old").unwrap();
        std::fs::write(&new, "new").unwrap();
        let read = |p: &Path| std::fs::read_to_string(p).unwrap();

        assert_eq!(swap_portable(&exe, &new, v("0.3.0"), v("0.4.0")).unwrap(), exe);
        assert_eq!(
            (read(&exe).as_str(), read(&dir.join("netSwitch-0.3.0.exe")).as_str()),
            ("new", "old")
        );

        // Named after its version: the new one goes beside it under its own name.
        let named = dir.join("netSwitch-0.3.0.exe");
        let next = dir.join("netSwitch-0.4.0.exe");
        assert_eq!(swap_portable(&named, &new, v("0.3.0"), v("0.4.0")).unwrap(), next);
        assert_eq!((read(&named).as_str(), read(&next).as_str()), ("old", "new"));

        // Nothing to copy: the old program is back where it was.
        assert!(swap_portable(&exe, &dir.join("missing"), v("0.4.0"), v("0.5.0")).is_err());
        assert_eq!(read(&exe), "new");
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
