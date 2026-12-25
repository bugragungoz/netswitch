/** The shapes the Rust side sends (crates/netswitch-core/src/model.rs and src-tauri). */

/** Bytes, or bytes per second: received (in, download) and sent (out, upload). */
export interface InOut {
  in: number;
  out: number;
}

export type Protocol = 'tcp' | 'udp';

export type TcpState =
  | 'closed' | 'listen' | 'synSent' | 'synReceived' | 'established' | 'finWait1' | 'finWait2'
  | 'closeWait' | 'closing' | 'lastAck' | 'timeWait' | 'deleteTcb';

export interface AppStat {
  key: string;
  name: string;
  path: string | null;
  pids: number[];
  rate: InOut;
  total: InOut;
  /** Bytes per second over the last minute, oldest first. */
  history: InOut[];
  connections: number;
  listening: number;
  hosts: number;
  firstSeen: number;
  lastActive: number | null;
  blocked: boolean;
  protected: boolean;
}

export interface ConnectionStat {
  app: string;
  appName: string;
  protocol: Protocol;
  localPort: number;
  remoteIp: string;
  remotePort: number;
  host: string | null;
  service: string | null;
  localNetwork: boolean;
  state: TcpState | null;
  open: boolean;
  rate: InOut;
  total: InOut;
  lastActive: number | null;
}

export interface Snapshot {
  at: number;
  perApp: boolean;
  rate: InOut;
  total: InOut;
  /** Bytes per second of all adapters over the last five minutes, oldest first. */
  history: InOut[];
  apps: AppStat[];
  connections: ConnectionStat[];
}

export interface BlockedApp {
  name: string;
  programs: string[];
  rules: number;
  complete: boolean;
}

export interface MonitorState {
  supported: boolean;
  admin: boolean;
  traceError: string | null;
  errors: string[];
  snapshot: Snapshot;
  blocked: BlockedApp[];
}

export interface Settings {
  /** 'system', or the id of a theme in src/styles/themes.json. */
  theme: string;
  language: 'system' | 'en' | 'tr';
  notifyNewApps: boolean;
  dailyBackup: boolean;
  rateUnit: 'bytes' | 'bits';
  interfaceSize: InterfaceSize;
  ownTitleBar: boolean;
  fillScreen: boolean;
  checkUpdates: boolean;
  tipsSeen: boolean;
}

export type InterfaceSize = 90 | 100 | 110 | 125 | 150;

export interface WindowState {
  maximized: boolean;
  fullscreen: boolean;
  focused: boolean;
}
export type WindowAction = 'minimize' | 'maximize' | 'fullscreen' | 'close';

export interface News {
  title: string;
  items: string[];
}

export type UpdateStatus =
  | { state: 'notAsked' }
  | { state: 'asking' }
  | { state: 'newest'; askedAt: number }
  | { state: 'available'; version: string; date: string; news: News[] }
  | { state: 'downloading'; version: string; got: number; size: number }
  | { state: 'ready'; version: string; installed: boolean }
  | { state: 'failed'; code: string; detail: string };

export interface AppOnline {
  key: string;
  name: string;
}
