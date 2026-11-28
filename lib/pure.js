/**
 * Pure helpers shared by the Host half and its tests.
 *
 * Kept dependency-free on purpose: the route fence is security-relevant, so it
 * must be testable without booting DSH.
 */

/** 127.0.0.0/8, ::1 and the IPv4-mapped form all count as loopback. */
export function isLoopbackAddress(address) {
  if (typeof address !== 'string') return false;
  const value = address.toLowerCase();
  return value === '::1'
    || value === '::ffff:127.0.0.1'
    || value.startsWith('127.');
}

/**
 * Plugin routes skip the kernel `/api` admission check, so this route carries
 * its own fence: the peer must be loopback, and the Host header must name a
 * loopback host — a rebinding page resolves its own name to 127.0.0.1 while
 * still sending that name as Host.
 */
export function isLoopbackRequest(req) {
  if (!req || typeof req !== 'object') return false;
  const socket = req.socket || req.connection;
  if (!socket || !isLoopbackAddress(socket.remoteAddress)) return false;
  const headers = req.headers || {};
  const host = String(headers.host || '').toLowerCase();
  if (!host) return false;
  const name = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0];
  return name === 'localhost' || name === '[::1]' || isLoopbackAddress(name);
}

export const DEFAULT_CONFIG = {
  /** How long a fetched balance stays authoritative, in minutes. */
  refreshMinutes: 5,
  /** Single-click behaviour: 'refresh' re-reads the balance, 'topup' opens the top-up page. */
  clickAction: 'refresh',
  /** Show bonus wallets next to the balance. */
  showBonus: true,
};

const CLICK_ACTIONS = ['refresh', 'topup'];

/** Coerce a row config into the shape the client understands, with bounds. */
export function resolveConfig(config) {
  const raw = config && typeof config === 'object' && !Array.isArray(config) ? config : {};
  const minutes = Number(raw.refreshMinutes);
  return {
    refreshMinutes: Number.isFinite(minutes) && minutes >= 1 && minutes <= 240
      ? Math.round(minutes)
      : DEFAULT_CONFIG.refreshMinutes,
    clickAction: CLICK_ACTIONS.includes(raw.clickAction) ? raw.clickAction : DEFAULT_CONFIG.clickAction,
    showBonus: typeof raw.showBonus === 'boolean' ? raw.showBonus : DEFAULT_CONFIG.showBonus,
  };
}
