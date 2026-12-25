//! Other copies of netSwitch: waiting for one to end, and noticing one that hangs.

use windows::core::HSTRING;
use windows::Win32::Foundation::{CloseHandle, LPARAM, WPARAM};
use windows::Win32::System::Threading::{OpenProcess, WaitForSingleObject, PROCESS_SYNCHRONIZE};
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowW, MessageBoxW, SendMessageTimeoutW, MB_ICONWARNING, MB_OK, MB_SETFOREGROUND, SMTO_ABORTIFHUNG, WM_NULL,
};

/// Waits until a process has ended, for at most `ms`. One that is gone already counts as ended.
pub fn wait_for_exit(pid: u32, ms: u32) {
    unsafe {
        if let Ok(process) = OpenProcess(PROCESS_SYNCHRONIZE, false, pid) {
            WaitForSingleObject(process, ms);
            let _ = CloseHandle(process);
        }
    }
}

/// Whether a copy with this identifier runs but does not answer. The names are those of
/// tauri-plugin-single-instance, which would leave without a word in this case.
pub fn running_copy_hangs(identifier: &str) -> bool {
    let class = HSTRING::from(format!("{identifier}-sic"));
    let name = HSTRING::from(format!("{identifier}-siw"));
    unsafe {
        let Ok(window) = FindWindowW(&class, &name) else {
            return false;
        };
        SendMessageTimeoutW(window, WM_NULL, WPARAM(0), LPARAM(0), SMTO_ABORTIFHUNG, 5000, None).0 == 0
    }
}

/// A plain Windows message, for when there is no window of our own to say it in.
pub fn say(title: &str, text: &str) {
    unsafe {
        MessageBoxW(
            None,
            &HSTRING::from(text),
            &HSTRING::from(title),
            MB_OK | MB_ICONWARNING | MB_SETFOREGROUND,
        );
    }
}
