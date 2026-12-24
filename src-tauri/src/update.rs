//! The in-app update: asks GitHub for the latest release, downloads its file, checks it, and puts
//! it in the place of this copy. Nothing is downloaded or installed without a click.
//!
//! Windows' own curl.exe does the network part, so there is no HTTP library to ship. The rules
//! (which release is newer, which file fits, is it the right one) are in `netswitch_core::update`.

use crate::commands::{CmdError, CmdResult};
use crate::monitor::Shared;
use netswitch_core::update::{self as rules, Copy, News, Release, ReleaseError, Version};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

const REPO: &str = "bugragungoz/netswitch";

/// The arguments one copy of netSwitch starts another with.
const AFTER_UPDATE: &str = "--after-update";
const UPDATE_FAILED: &str = "--update-failed";
const INSTALL_UPDATE: &str = "--install-update";

/// What the About section shows: always exactly one of these.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "state", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Status {
    NotAsked,
    Asking,
    Newest {
        asked_at: u64,
    },
    Available {
        version: String,
        date: String,
        news: Vec<News>,
    },
    Downloading {
        version: String,
        got: u64,
        size: u64,
    },
    Ready {
        version: String,
        installed: bool,
    },
    Failed {
        code: &'static str,
        detail: String,
    },
}

pub struct Updater {
    status: Mutex<Status>,
    release: Mutex<Option<Release>>,
    cancelled: AtomicBool,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

impl Updater {
    pub fn new(failed: Option<String>) -> Self {
        Self {
            status: Mutex::new(match failed {
                Some(detail) => Status::Failed {
                    code: "install",
                    detail,
                },
                None => Status::NotAsked,
            }),
            release: Mutex::new(None),
            cancelled: AtomicBool::new(false),
        }
    }
}

/// Where releases come from.
struct Origin {
    latest: String,
    raw: String,
    downloads: String,
    protocol: &'static str,
}

fn origin() -> Origin {
    // Only in debug builds, for tests/app/update.mjs: a server on this computer plays GitHub.
    #[cfg(debug_assertions)]
    if let Ok(base) = std::env::var("NETSWITCH_TEST_RELEASES") {
        return Origin {
            latest: format!("{base}latest"),
            raw: base.clone(),
            downloads: base,
            protocol: "=http",
        };
    }
    Origin {
        latest: format!("https://api.github.com/repos/{REPO}/releases/latest"),
        raw: format!("https://raw.githubusercontent.com/{REPO}/"),
        downloads: format!("https://github.com/{REPO}/releases/download/"),
        protocol: "=https",
    }
}

fn system_program(name: &str) -> PathBuf {
    if cfg!(windows) {
        let root = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".into());
        Path::new(&root).join("System32").join(format!("{name}.exe"))
    } else {
        name.into()
    }
}

fn quiet(program: impl AsRef<std::ffi::OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    command
}

/// curl with everything both requests share. It sends no more than the program's name.
fn curl(origin: &Origin) -> Command {
    let mut c = quiet(system_program("curl"));
    c.args(["--disable", "--silent", "--fail", "--location", "--max-redirs", "5"])
        .args(["--proto", origin.protocol, "--proto-redir", origin.protocol])
        .args(["--user-agent", "netSwitch", "--connect-timeout", "15"])
        .stdin(Stdio::null())
        .stderr(Stdio::null());
    c
}

/// What went wrong, from curl's exit code: 22 is an HTTP error, 23 a file that cannot be written.
fn curl_error(code: Option<i32>) -> CmdError {
    let name = match code {
        Some(22) => "refused",
        Some(23) => "notWritable",
        _ => "offline",
    };
    CmdError::new(name, code.map(|c| format!("curl {c}")).unwrap_or_default())
}

fn fetch(origin: &Origin, url: &str) -> CmdResult<String> {
    let out = curl(origin)
        .args(["--max-time", "30", "--max-filesize", "4000000", "--url", url])
        .output()
        .map_err(|e| CmdError::new("offline", e.to_string()))?;
    if !out.status.success() {
        return Err(curl_error(out.status.code()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).into_owned())
}

fn this_exe() -> CmdResult<PathBuf> {
    std::env::current_exe().map_err(|e| CmdError::new("notWritable", e.to_string()))
}

fn running_version(app: &AppHandle) -> Version {
    Version::parse(&app.package_info().version.to_string()).unwrap_or(Version([0; 3]))
}

fn folder(app: &AppHandle) -> CmdResult<PathBuf> {
    let not_writable = |e: String| CmdError::new("notWritable", e);
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| not_writable(e.to_string()))?
        .join("updates");
    std::fs::create_dir_all(&dir).map_err(|e| not_writable(e.to_string()))?;
    Ok(dir)
}

fn set(app: &AppHandle, status: Status) {
    *lock(&app.state::<Updater>().status) = status.clone();
    let _ = app.emit("update-status", status);
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn ask(app: &AppHandle) -> CmdResult<Status> {
    let origin = origin();
    let running = running_version(app);
    let answer = fetch(&origin, &origin.latest)?;
    let newest = |status| {
        *lock(&app.state::<Updater>().release) = None;
        Ok(status)
    };
    let release = match rules::read_release(&answer, Copy::of(&this_exe()?), &origin.downloads) {
        Ok(release) => release,
        Err(ReleaseError::Unreadable) => return Err(CmdError::new("refused", "")),
        Err(ReleaseError::NoFile) => {
            // An older release without these files is no problem of a newer copy.
            let tag = serde_json::from_str::<serde_json::Value>(&answer).ok();
            let version = tag.and_then(|v| v["tag_name"].as_str().and_then(Version::parse));
            if version.is_some_and(|v| v <= running) {
                return newest(Status::Newest { asked_at: now_ms() });
            }
            return Err(CmdError::new("noFile", ""));
        }
    };
    if release.version <= running {
        return newest(Status::Newest { asked_at: now_ms() });
    }
    // Without the changelog the update still works; it only says less.
    let news = fetch(&origin, &format!("{}{}/CHANGELOG.md", origin.raw, release.tag))
        .map(|text| rules::news(&text, running, release.version))
        .unwrap_or_default();
    let status = Status::Available {
        version: release.version.to_string(),
        date: release.date.clone(),
        news,
    };
    *lock(&app.state::<Updater>().release) = Some(release);
    Ok(status)
}

/// Downloads the release to a `.part` file, checks it, and gives it its name.
fn download(app: &AppHandle, release: &Release) -> CmdResult<Option<Status>> {
    let origin = origin();
    let dir = folder(app)?;
    let not_writable = |e: std::io::Error| CmdError::new("notWritable", e.to_string());
    let part = dir.join(format!("{}.part", release.file_name));
    let file = dir.join(&release.file_name);
    let _ = std::fs::remove_file(&part);
    let version = release.version.to_string();
    let mut child = curl(&origin)
        .args(["--speed-limit", "1", "--speed-time", "30", "--max-filesize"])
        .arg(release.size.to_string())
        .arg("--output")
        .arg(&part)
        .args(["--url", &release.url])
        .stdout(Stdio::null())
        .spawn()
        .map_err(|e| CmdError::new("offline", e.to_string()))?;
    let status = loop {
        if app.state::<Updater>().cancelled.load(Ordering::SeqCst) {
            let _ = child.kill();
            let _ = child.wait();
            let _ = std::fs::remove_file(&part);
            return Ok(None);
        }
        if let Some(status) = child.try_wait().map_err(not_writable)? {
            break status;
        }
        set(
            app,
            Status::Downloading {
                version: version.clone(),
                got: std::fs::metadata(&part).map(|m| m.len()).unwrap_or(0),
                size: release.size,
            },
        );
        std::thread::sleep(Duration::from_millis(200));
    };
    if !status.success() {
        let _ = std::fs::remove_file(&part);
        return Err(curl_error(status.code()));
    }
    let checked = rules::check_file(&part, &release.sha256).map_err(not_writable)?;
    if checked.is_none() {
        let _ = std::fs::remove_file(&part);
        return Err(CmdError::new("corrupt", ""));
    }
    drop(checked);
    let _ = std::fs::remove_file(&file);
    std::fs::rename(&part, &file).map_err(not_writable)?;
    Ok(Some(Status::Ready {
        version,
        installed: Copy::of(&this_exe()?) == Copy::Installed,
    }))
}

/// Starts what replaces this copy. The caller then ends the program, which is what it waits for.
fn hand_over(app: &AppHandle, release: &Release) -> CmdResult<()> {
    let not_writable = |e: std::io::Error| CmdError::new("notWritable", e.to_string());
    let start = |e: std::io::Error| CmdError::new("install", e.to_string());
    let dir = folder(app)?;
    let file = dir.join(&release.file_name);
    let exe = this_exe()?;
    let pid = std::process::id().to_string();
    // Checked again and held: the file has waited in a folder other programs can write to.
    let Some(_file) = rules::check_file(&file, &release.sha256).map_err(not_writable)? else {
        let _ = std::fs::remove_file(&file);
        return Err(CmdError::new("corrupt", ""));
    };
    match Copy::of(&exe) {
        Copy::Portable => {
            let next =
                rules::swap_portable(&exe, &file, running_version(app), release.version).map_err(not_writable)?;
            quiet(next).args([AFTER_UPDATE, &pid]).spawn().map_err(start)?;
        }
        Copy::Installed => {
            // The installer replaces this program, so a copy of it waits, installs and starts the new one.
            let helper = dir.join("netSwitch-update.exe");
            std::fs::copy(&exe, &helper).map_err(not_writable)?;
            let own = std::fs::File::open(&exe)
                .and_then(rules::sha256_hex)
                .map_err(not_writable)?;
            let Some(_helper) = rules::check_file(&helper, &own).map_err(not_writable)? else {
                return Err(CmdError::new("corrupt", ""));
            };
            quiet(&helper)
                .arg(INSTALL_UPDATE)
                .arg(&file)
                .args([&release.sha256, &pid])
                .arg(&exe)
                .spawn()
                .map_err(start)?;
        }
    }
    Ok(())
}

/// Runs in the copy `hand_over` starts for an installed netSwitch: waits for it to end, installs,
/// and starts whatever is then there, the new version or, when Windows refused, the old one.
fn install(file: &Path, sha256: &str, pid: &str, exe: &Path) {
    wait_for(pid);
    let failure = match rules::check_file(file, sha256) {
        Ok(Some(_held)) => quiet(system_program("msiexec"))
            .arg("/i")
            .arg(file)
            .args(["/passive", "/norestart"])
            .status()
            .map_or_else(
                |e| Some(e.to_string()),
                |s| match s.code() {
                    Some(0 | 3010) => None,
                    code => Some(format!("msiexec {}", code.unwrap_or(-1))),
                },
            ),
        Ok(None) => Some("SHA-256".into()),
        Err(e) => Some(e.to_string()),
    };
    let pid = std::process::id().to_string();
    let mut next = Command::new(exe);
    match failure {
        None => next.args([AFTER_UPDATE, &pid]),
        Some(why) => next.args([UPDATE_FAILED, &why]),
    };
    let _ = next.spawn();
}

fn wait_for(_pid: &str) {
    #[cfg(windows)]
    if let Ok(pid) = _pid.parse() {
        netswitch_core::windows::instance::wait_for_exit(pid, 60_000);
    }
}

pub enum Start {
    /// This process was only there to install; it is done.
    Done,
    /// Open the window; an update before this start may have failed, and why.
    Window { failed: Option<String> },
}

/// Looks at how this process was started, before anything else happens.
pub fn at_start(args: &[String]) -> Start {
    let mut failed = None;
    match args {
        [_, mode, file, sha256, pid, exe] if mode == INSTALL_UPDATE => {
            install(Path::new(file), sha256, pid, Path::new(exe));
            return Start::Done;
        }
        // The old copy may still hold the single-instance lock.
        [_, mode, pid] if mode == AFTER_UPDATE => wait_for(pid),
        [_, mode, why] if mode == UPDATE_FAILED => failed = Some(why.clone()),
        _ => {}
    }
    Start::Window { failed }
}

/// Removes what an earlier update left. A helper that still runs stays until the next start.
pub fn clean_up(app: &AppHandle) {
    if let Ok(dir) = folder(app) {
        for entry in std::fs::read_dir(dir).into_iter().flatten().flatten() {
            let _ = std::fs::remove_file(entry.path());
        }
    }
}

/// Runs one step off the window's thread. Only one runs at a time: the caller has already put the
/// status in a state that offers no other.
async fn step(
    app: AppHandle,
    silent: bool,
    work: impl FnOnce(&AppHandle) -> CmdResult<Status> + Send + 'static,
) -> CmdResult<()> {
    tauri::async_runtime::spawn_blocking(move || {
        let shared = app.state::<Arc<Shared>>().inner().clone();
        shared.updating.store(true, Ordering::SeqCst);
        let next = work(&app).unwrap_or_else(|e| {
            if silent {
                Status::NotAsked
            } else {
                Status::Failed {
                    code: e.code,
                    detail: e.detail,
                }
            }
        });
        set(&app, next);
        // The monitor sees curl a step or two after it ran.
        std::thread::sleep(Duration::from_secs(3));
        shared.updating.store(false, Ordering::SeqCst);
    })
    .await
    .map_err(|e| CmdError::new("internal", e.to_string()))
}

#[tauri::command]
pub fn update_status(updater: tauri::State<'_, Updater>) -> Status {
    lock(&updater.status).clone()
}

/// Asks for the latest release. At the start (`silent`) a failure is not mentioned.
#[tauri::command]
pub async fn update_ask(app: AppHandle, silent: bool) -> CmdResult<()> {
    {
        let updater = app.state::<Updater>();
        let mut status = lock(&updater.status);
        let busy = matches!(
            *status,
            Status::Asking | Status::Downloading { .. } | Status::Ready { .. }
        );
        // What went wrong with the last update stays readable after an automatic question.
        if busy || (silent && matches!(*status, Status::Failed { .. })) {
            return Ok(());
        }
        *status = Status::Asking;
    }
    set(&app, Status::Asking);
    step(app, silent, ask).await
}

#[tauri::command]
pub async fn update_download(app: AppHandle) -> CmdResult<()> {
    let (release, before) = {
        let updater = app.state::<Updater>();
        let release = lock(&updater.release).clone();
        let mut status = lock(&updater.status);
        let (Some(release), Status::Available { version, .. }) = (release, status.clone()) else {
            return Ok(());
        };
        let before = status.clone();
        *status = Status::Downloading {
            version,
            got: 0,
            size: release.size,
        };
        updater.cancelled.store(false, Ordering::SeqCst);
        (release, before)
    };
    step(app, false, move |app| Ok(download(app, &release)?.unwrap_or(before))).await
}

#[tauri::command]
pub fn update_cancel(updater: tauri::State<'_, Updater>) {
    updater.cancelled.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub async fn update_install(app: AppHandle) -> CmdResult<()> {
    let release = {
        let updater = app.state::<Updater>();
        let ready = matches!(*lock(&updater.status), Status::Ready { .. });
        let release = lock(&updater.release).clone();
        release.filter(|_| ready)
    };
    let Some(release) = release else { return Ok(()) };
    let work = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || hand_over(&work, &release))
        .await
        .map_err(|e| CmdError::new("internal", e.to_string()))?;
    match result {
        Ok(()) => {
            crate::window::remember(&app);
            app.exit(0);
        }
        Err(e) => set(
            &app,
            Status::Failed {
                code: e.code,
                detail: e.detail,
            },
        ),
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_normal_start_opens_the_window() {
        let args = |list: &[&str]| list.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        for (list, expected) in [
            (vec!["netswitch"], None),
            (vec!["netswitch", "--after-update", "0"], None),
            (
                vec!["netswitch", "--update-failed", "msiexec 1602"],
                Some("msiexec 1602"),
            ),
            (vec!["netswitch", "--install-update"], None),
        ] {
            match at_start(&args(&list)) {
                Start::Window { failed } => assert_eq!(failed.as_deref(), expected, "{list:?}"),
                Start::Done => panic!("{list:?} did not open the window"),
            }
        }
    }

    #[test]
    fn a_release_build_asks_github_over_https_only() {
        let o = origin();
        assert!(o
            .latest
            .starts_with("https://api.github.com/repos/bugragungoz/netswitch/"));
        assert_eq!(o.protocol, "=https");
    }
}
