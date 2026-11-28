/**
 * dsh-balance-chip — Host half.
 *
 * The UI lives in `client.js`. This half exists for one reason: a browser
 * plugin cannot read its bundle row's `config`, so the Host publishes the
 * resolved settings over a tiny read-only route and the client fetches them.
 *
 * The payload carries presentation preferences only — no credentials, no
 * account data.
 */

/** Defaults; every field is optional in the patch row. */
const DEFAULTS = {
  /** How long a fetched balance stays authoritative, in minutes. */
  refreshMinutes: 5,
  /** Single-click behaviour: 'refresh' re-reads the balance, 'topup' opens the top-up page. */
  clickAction: 'refresh',
  /** Show bonus wallets next to the balance. */
  showBonus: true,
};

const CONFIG_PATH = '/api/balance-chip/config';

function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function resolveConfig(config) {
  const raw = config && typeof config === 'object' ? config : {};
  const minutes = Number(raw.refreshMinutes);
  return {
    refreshMinutes: Number.isFinite(minutes) && minutes >= 1 && minutes <= 240
      ? Math.round(minutes)
      : DEFAULTS.refreshMinutes,
    clickAction: pick(raw.clickAction, ['refresh', 'topup'], DEFAULTS.clickAction),
    showBonus: typeof raw.showBonus === 'boolean' ? raw.showBonus : DEFAULTS.showBonus,
  };
}

export function apply(ctx, config) {
  const settings = resolveConfig(config);

  // `webServer` may not exist yet when plugins mount, and reading it once at
  // apply time yields undefined in the web composition — wait for it instead.
  ctx.inject(['webServer'], (scoped) => {
    scoped.effect(() => scoped.webServer.register({
      kind: 'exact',
      path: CONFIG_PATH,
      handler: (req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8', allow: 'GET, HEAD' });
          res.end('method not allowed');
          return;
        }
        const body = JSON.stringify(settings);
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'content-length': Buffer.byteLength(body),
          'cache-control': 'no-store',
        });
        res.end(req.method === 'HEAD' ? undefined : body);
      },
    }), 'balance-chip: config route');
  });
}
