window.__ModuleLoader__.load({
  // Must equal the package name exactly — the loader binds the browser factory
  // to the bundle row by this id.
  id: '@hanfei799/dsh-balance-chip',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const TOP_UP_FALLBACK = 'https://platform.deepseek.com/top_up';
    /** Defaults; the Host publishes the row config over /api/balance-chip/config. */
    const settings = {
      refreshMinutes: 5,
      clickAction: 'refresh',
      showBonus: true,
    };
    /** How long a fetched balance outranks the cached snapshot. */
    const ttlMs = () => settings.refreshMinutes * 60 * 1000;
    /** Double-click window: a second click inside this opens the top-up page. */
    const DOUBLE_CLICK_MS = 260;
    /** Mount-time fetch attempts; the account service may not be ready yet. */
    const BOOT_DELAYS = [600, 2000, 4500, 9000];
    /** How often to re-check for an expired value. */
    const CHECK_MS = 60000;

    const CURRENCY_SYMBOL = { CNY: '\u00a5', USD: '$', EUR: '\u20ac', JPY: '\u00a5', GBP: '\u00a3' };

    function read(ctx, live) {
      let ui;
      try {
        ui = ctx.get('accountUi');
      } catch (error) {
        return { kind: 'idle' };
      }
      if (!ui || typeof ui.getSnapshot !== 'function') return { kind: 'idle' };

      const snap = ui.getSnapshot();
      const view = snap && snap.view;
      if (!view || view.status !== 'credential-stored') return { kind: 'signed-out' };

      const details = snap && snap.details;
      const fresh = live && Date.now() - live.at < ttlMs();
      const balance = (fresh && live.balance) || (details && details.balance);
      if (!balance) return { kind: 'loading' };
      if (balance.status !== 'ready') return { kind: 'unavailable' };

      const wallet = (w) => ({
        amount: String(w.balance),
        currency: w.currency === 'CNY' ? 'CNY' : (w.currency || 'CNY'),
      });
      const main = (balance.value || []).map(wallet);
      const showBonus = settings.showBonus;
      const bonus = showBonus
        ? (balance.bonusWallets || []).filter((w) => Number(w.balance) > 0).map(wallet)
        : [];
      const wallets = (balance.value || []).map(wallet);
      const bonusAll = showBonus ? (balance.bonusWallets || []).map(wallet) : [];
      const links = (view && view.links) || {};
      const topUpUrl = typeof links.topUpUrl === 'string' && links.topUpUrl.length > 0
        ? links.topUpUrl
        : null;
      return { kind: 'ready', main, bonus, wallets, bonusAll, topUpUrl, at: fresh ? live.at : null };
    }

    function money(amount, currency, zh) {
      const symbol = CURRENCY_SYMBOL[currency];
      const value = Number(amount);
      if (!Number.isFinite(value)) return (symbol ? symbol : currency + ' ') + amount;
      const abs = Math.abs(value);
      const digits = abs > 0 && abs < 0.01 ? 4 : 2;
      const text = value.toLocaleString(zh ? 'zh-CN' : 'en-US', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
      return symbol ? symbol + text : currency + ' ' + text;
    }

    const styles = {
      icon: {
        display: 'block',
        flex: 'none',
        color: 'var(--dsw-alias-label-tertiary)',
      },
      root: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        margin: 0,
        padding: '1px 6px',
        border: 0,
        borderRadius: 6,
        background: 'transparent',
        color: 'var(--dsw-alias-label-tertiary)',
        font: 'inherit',
        fontSize: 12,
        lineHeight: '18px',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        cursor: 'pointer',
        transition: 'background-color .12s, color .12s',
      },
      hover: { background: 'var(--dsw-alias-interactive-bg-hover)' },
      amount: { color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums' },
      amountHover: { color: 'var(--dsw-alias-label-primary)', textDecoration: 'underline', textUnderlineOffset: 2 },
      bonus: { color: 'var(--dsw-alias-label-tertiary)', fontVariantNumeric: 'tabular-nums' },
      busy: { opacity: 0.55 },
      warn: { color: 'var(--dsw-alias-state-error-primary)' },
      inert: { cursor: 'default' },
    };

    /** Line icon matching the neighbouring composer status items (14px, stroke). */
    function WalletIcon() {
      return h('svg', {
        width: 14,
        height: 14,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.3,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: styles.icon,
        'aria-hidden': true,
      },
      h('path', { d: 'M2 5.6A1.6 1.6 0 0 1 3.6 4h8.8A1.6 1.6 0 0 1 14 5.6v6.8a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 12.4z' }),
      h('path', { d: 'M2 7.4h12' }),
      h('path', { d: 'M10.6 10.4h1.6' }));
    }

    function BalanceChip(props) {
      const state = props.state;
      const busy = props.busy;
      const error = props.error;
      const zh = props.zh;
      const onActivate = props.onActivate;
      const [hover, setHover] = React.useState(false);

      if (state.kind === 'idle') return null;

      if (state.kind === 'signed-out') {
        return h('span', { style: Object.assign({}, styles.root, styles.inert) },
          h(WalletIcon),
          h('span', null, zh ? '未登录' : 'Signed out'));
      }

      if (state.kind === 'loading' || state.kind === 'unavailable') {
        return h('span', {
          style: Object.assign({}, styles.root, styles.inert),
          title: error || '',
        },
        h(WalletIcon),
        h('span', null, zh ? '余额' : 'Balance'),
        h('span', { style: styles.amount }, '\u2014'));
      }

      const main = state.main.map((w) => money(w.amount, w.currency, zh)).join(' \u00b7 ');
      const bonus = state.bonus.map((w) => money(w.amount, w.currency, zh)).join(' \u00b7 ');
      const walletLines = (state.wallets || []).length > 1
        ? (state.wallets || []).map((w) => '\u00b7 ' + money(w.amount, w.currency, zh))
        : [];
      const bonusLines = (state.bonusAll || [])
        .filter((w) => Number(w.amount) > 0)
        .map((w) => '\u00b7 ' + (zh ? '赠送 ' : 'Bonus ') + money(w.amount, w.currency, zh));
      const title = [
        (zh ? '账户余额：' : 'Balance: ') + (main || '\u2014'),
        ...walletLines,
        ...bonusLines,
        state.at
          ? (zh ? '更新于 ' : 'Fetched ') + new Date(state.at).toLocaleTimeString(zh ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit' })
          : (zh ? '数据来自账户缓存' : 'from account cache'),
        error ? (zh ? '刷新失败：' : 'Refresh failed: ') + error : '',
        zh ? '单击刷新 · 双击前往充值' : 'Click to refresh · double-click to top up',
      ].filter(Boolean).join('\n');

      return h('button', {
        type: 'button',
        style: Object.assign({}, styles.root, hover ? styles.hover : null, busy ? styles.busy : null),
        title,
        onMouseDown: (event) => { if (event.detail > 1) event.preventDefault(); },
        onClick: onActivate,
        onMouseEnter: () => setHover(true),
        onMouseLeave: () => setHover(false),
        onFocus: () => setHover(true),
        onBlur: () => setHover(false),
      },
      h(WalletIcon),
      h('span', null, zh ? '余额' : 'Balance'),
      h('span', { style: hover ? Object.assign({}, styles.amount, styles.amountHover) : styles.amount }, main || '\u2014'),
      bonus ? h('span', { style: styles.bonus }, '+ ' + bonus) : null,
      busy ? h('span', { style: styles.bonus }, '\u21bb') : null,
      error && !busy ? h('span', { style: styles.warn }, '!') : null);
    }

    return {
      inject: ['slots', 'locale', 'remote.account'],
      apply(ctx) {
        const listeners = new Set();
        let live = null;
        let fetching = false;
        let lastError = null;
        let current = read(ctx, live);

        /** Interface language: DSH's own locale wins over the browser's. */
        const prefersZh = () => {
          try {
            const snap = ctx.locale && ctx.locale.getSnapshot ? ctx.locale.getSnapshot() : null;
            const active = snap && typeof snap.active === 'string' ? snap.active : '';
            if (active) return /^zh/i.test(active);
          } catch (error) {
            /* fall through to the browser language */
          }
          const raw = (typeof navigator !== 'undefined' && navigator.language) || 'zh';
          return /^zh/i.test(String(raw));
        };

        const notify = () => { for (const listener of listeners) listener(); };
        const reconcile = () => {
          const next = read(ctx, live);
          if (JSON.stringify(next) === JSON.stringify(current)) return;
          current = next;
          notify();
        };

        /**
         * Pull the row config the Host publishes. Browser plugins cannot read
         * their bundle row's `config`, so this route is the only way in; any
         * failure keeps the built-in defaults.
         */
        const loadConfig = async () => {
          try {
            const response = await fetch('/api/balance-chip/config', {
              headers: { accept: 'application/json' },
              credentials: 'same-origin',
              cache: 'no-store',
            });
            if (!response.ok) return;
            const json = await response.json();
            if (!json || typeof json !== 'object') return;
            const minutes = Number(json.refreshMinutes);
            if (Number.isFinite(minutes)) {
              settings.refreshMinutes = Math.min(240, Math.max(1, Math.round(minutes)));
            }
            if (json.clickAction === 'refresh' || json.clickAction === 'topup') {
              settings.clickAction = json.clickAction;
            }
            if (typeof json.showBonus === 'boolean') settings.showBonus = json.showBonus;
            reconcile();
            notify();
          } catch (error) {
            /* keep defaults */
          }
        };

        const fetchBalance = async () => {
          if (fetching) return false;
          fetching = true;
          notify();
          try {
            const ui = ctx.get('accountUi');
            if (!ui || typeof ui.clientMetadata !== 'function') {
              throw new Error(prefersZh() ? 'accountUi 服务未就绪' : 'accountUi not ready');
            }
            const snap = ctx.locale && ctx.locale.getSnapshot ? ctx.locale.getSnapshot() : null;
            const locale = snap && snap.active ? snap.active : 'zh_CN';
            const meta = ui.clientMetadata(locale);
            const account = ctx.get('remote.account');
            if (!account || typeof account.getBalance !== 'function') {
              throw new Error(prefersZh() ? 'remote.account 服务不可用' : 'remote.account unavailable');
            }
            const result = await account.getBalance(meta);
            if (!result || !result.ok) {
              const detail = result && result.error && (result.error.code || result.error.message);
              throw new Error((prefersZh() ? '请求被拒绝' : 'request rejected') + (detail ? '（' + detail + '）' : ''));
            }
            const value = result.value;
            if (!value || value.status !== 'ready') {
              throw new Error((prefersZh() ? '余额状态非 ready' : 'balance status') + '（' + (value && value.status) + '）');
            }
            live = { balance: value, at: Date.now() };
            lastError = null;
            return true;
          } catch (error) {
            lastError = String((error && error.message) || error);
            try { console.warn('[balance-chip] refresh failed:', error); } catch (ignored) { /* no console */ }
            return false;
          } finally {
            fetching = false;
            reconcile();
            notify();
          }
        };

        // The official snapshot wins on sign-in/sign-out, and whenever it
        // actually carries a balance: `refresh()` fetches profile and balance
        // together, so its copy is fresher than ours right after (for example)
        // returning from the top-up page. Only keep our fetched value while the
        // official side has none to offer.
        ctx.effect(() => {
          const dispose = ctx.on('account-ui/change', () => {
            const ui = ctx.get('accountUi');
            const snap = ui && ui.getSnapshot ? ui.getSnapshot() : null;
            const view = snap && snap.view;
            const balance = snap && snap.details && snap.details.balance;
            if (!view || view.status !== 'credential-stored') {
              live = null;   // signed out: drop the fetched value
              lastError = null;
            } else if (balance && balance.status === 'ready') {
              live = null;   // official just refreshed; its values are newer
              lastError = null;
            }
            reconcile();
          });
          return () => {
            if (typeof dispose === 'function') dispose();
            else if (dispose && typeof dispose.dispose === 'function') dispose.dispose();
          };
        }, 'balance-chip: account changes');

        // Periodic check: an expired fetched value falls back to the cache, so
        // refresh it instead of quietly showing a stale number.
        ctx.effect(() => {
          const timer = setInterval(() => {
            if (fetching) return;
            if (!live || Date.now() - live.at >= ttlMs()) {
              const state = read(ctx, live);
              if (state.kind === 'ready' || state.kind === 'loading' || state.kind === 'unavailable') {
                fetchBalance();
                return;
              }
            }
            reconcile();
          }, CHECK_MS);
          return () => clearInterval(timer);
        }, 'balance-chip: expiry check');

        function Host() {
          const [, force] = React.useState(0);
          const timer = React.useRef(null);
          const retries = React.useRef([]);

          React.useEffect(() => {
            const listener = () => force((n) => n + 1);
            listeners.add(listener);
            reconcile();
            loadConfig();

            retries.current = BOOT_DELAYS.map((delay) => setTimeout(() => {
              if (live) return;
              fetchBalance();
            }, delay));

            return () => {
              listeners.delete(listener);
              if (timer.current) clearTimeout(timer.current);
              for (const id of retries.current) clearTimeout(id);
              retries.current = [];
            };
          }, []);

          const openTopUp = () => {
            const url = (current && current.topUpUrl) || TOP_UP_FALLBACK;
            try {
              window.open(url, '_blank', 'noopener,noreferrer');
            } catch (error) {
              /* popup blocked */
            }
          };

          const onActivate = (event) => {
            const count = event && event.detail ? event.detail : 1;
            // clickAction: 'topup' makes a single click jump to the top-up page.
            if (settings.clickAction === 'topup') {
              openTopUp();
              return;
            }
            if (count > 1) {
              if (timer.current) {
                clearTimeout(timer.current);
                timer.current = null;
              }
              openTopUp();
              return;
            }
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => {
              timer.current = null;
              fetchBalance();
            }, DOUBLE_CLICK_MS);
          };

          return h(BalanceChip, { state: current, busy: fetching, error: lastError, zh: prefersZh(), onActivate });
        }

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'balance-chip',
          order: 40,
        }, Host));
      },
    };
  },
});
