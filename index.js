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

import { isLoopbackRequest, resolveConfig } from './lib/pure.js';

const CONFIG_PATH = '/api/balance-chip/config';

export function apply(ctx, config) {
  const settings = resolveConfig(config);

  // `webServer` may not exist yet when plugins mount, and reading it once at
  // apply time yields undefined in the web composition — wait for it instead.
  ctx.inject(['webServer'], (scoped) => {
    scoped.effect(() => scoped.webServer.register({
      kind: 'exact',
      path: CONFIG_PATH,
      handler: (req, res) => {
        if (!isLoopbackRequest(req)) {
          res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
          res.end('forbidden');
          return;
        }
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
