import { logLevels, type LogLevel } from './settings/schema';
import { getSettings } from './settings/store';

/**
 * Loggnivån styrs från systeminställningarna. Appen loggar med console.*, så konsolens metoder
 * filtreras efter nivån; utdataformatet ändras inte.
 */

const REFRESH_MS = 5000;
const rank = (level: LogLevel) => logLevels.indexOf(level);

let current: LogLevel = 'info';

// console-metod → nivå den loggar på
const methodLevels = {
  trace: 'trace',
  debug: 'debug',
  log: 'info',
  info: 'info',
  warn: 'warn',
  error: 'error',
} as const satisfies Record<string, LogLevel>;

export function currentLogLevel(): LogLevel {
  return current;
}

function apply(level: LogLevel) {
  if (level === current) return;
  // Loggas på warn så att ändringen syns även vid nivå warn
  if (rank(level) <= rank('warn')) {
    console.warn(`[logging] level ${current} -> ${level}`);
  }
  current = level;
}

export function installLogLevelFilter() {
  const globalFlag = globalThis as { logFilterInstalled?: boolean };
  if (globalFlag.logFilterInstalled) return;
  globalFlag.logFilterInstalled = true;

  for (const [method, level] of Object.entries(methodLevels) as [keyof typeof methodLevels, LogLevel][]) {
    // Filtret ersätter avsiktligt konsolens metoder
    // eslint-disable-next-line no-console
    const original = console[method].bind(console);
    // eslint-disable-next-line no-console
    console[method] = (...args: unknown[]) => {
      if (rank(level) >= rank(current)) original(...args);
    };
  }

  const refresh = async () => {
    try {
      apply((await getSettings('logging')).level);
    } catch {
      // Databasen kan saknas vid start; nivån behålls tills den svarar
    }
  };
  void refresh();
  setInterval(() => void refresh(), REFRESH_MS).unref();
}
