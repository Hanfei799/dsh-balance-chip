window.__ModuleLoader__.load({
  // Must equal the package name exactly — the loader binds the browser factory
  // to the bundle row by this id.
  id: '@hanfei799/dsh-balance-chip',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const isZh = () => {
      const raw = (typeof navigator !== 'undefined' && navigator.language) || 'zh';
      return String(raw).toLowerCase().indexOf('zh') === 0;
    };

    const TOP_UP_FALLBACK = 'https://platform.deepseek.com/top_up';
    const LIVE_TTL_MS = 10 * 60 * 1000;
    const DOUBLE_CLICK_MS = 260;
    /** Mount-time fetch attempts; the account service may not be ready yet. */
    const BOOT_DELAYS = [600, 2000, 4500, 9000];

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
      const usableLive = live && Date.now() - live.at < LIVE_TTL_MS ? live.balance : null;
      const balance = usableLive || (details && details.balance);
      if (!balance) return { kind: 'loading' };
      if (balance.status !== 'ready') return { kind: 'unavailable' };

      const wallet = (w) => ({
        amount: String(w.balance),
        currency: w.currency === 'CNY' ? 'CNY' : (w.currency || 'CNY'),
      });
      const main = (balance.value || []).map(wallet);
      const bonus = (balance.bonusWallets || []).filter((w) => Number(w.balance) > 0).map(wallet);
      const wallets = (balance.value || []).map(wallet);
      const bonusAll = (balance.bonusWallets || []).map(wallet);
      const links = (view && view.links) || {};
      const topUpUrl = typeof links.topUpUrl === 'string' && links.topUpUrl.length > 0
        ? links.topUpUrl
        : null;
      return { kind: 'ready', main, bonus, wallets, bonusAll, topUpUrl, at: usableLive ? live.at : null };
    }

    function money(amount, currency) {
      const symbol = currency === 'CNY' ? '\u00a5' : '$';
      const value = Number(amount);
      if (!Number.isFinite(value)) return symbol + amount;
      const abs = Math.abs(value);
      const digits = abs > 0 && abs < 0.01 ? 4 : 2;
      const text = value.toLocaleString(isZh() ? 'zh-CN' : 'en-US', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
      return symbol + text;
    }

    const styles = {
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

    function BalanceChip(props) {
      const state = props.state;
      const busy = props.busy;
      const error = props.error;
      const onActivate = props.onActivate;
      const [hover, setHover] = React.useState(false);

      if (state.kind === 'idle') return null;

      if (state.kind === 'signed-out') {
        return h('span', { style: Object.assign({}, styles.root, styles.inert) },
          h('span', null, isZh() ? '未登录' : 'Signed out'));
      }

      if (state.kind === 'loading' || state.kind === 'unavailable') {
        return h('span', {
          style: Object.assign({}, styles.root, styles.inert),
          title: error || '',
        },
        h('span', null, isZh() ? '余额' : 'Balance'),
        h('span', { style: styles.amount }, '\u2014'));
      }

      const main = state.main.map((w) => money(w.amount, w.currency)).join(' \u00b7 ');
      const bonus = state.bonus.map((w) => money(w.amount, w.currency)).join(' \u00b7 ');
      const walletLines = (state.wallets || []).length > 1
        ? (state.wallets || []).map(
          (w) => '\u00b7 ' + (w.currency === 'CNY' ? '\u00a5' : '$') + ' ' + money(w.amount, w.currency).replace(/^[\u00a5$]/, ''),
        )
        : [];
      const bonusLines = (state.bonusAll || [])
        .filter((w) => Number(w.amount) > 0)
        .map((w) => '\u00b7 ' + (isZh() ? '赠送 ' : 'Bonus ') + money(w.amount, w.currency));
      const title = [
        (isZh() ? '账户余额：' : 'Balance: ') + (main || '\u2014'),
        ...walletLines,
        ...bonusLines,
        state.at
          ? (isZh() ? '更新于 ' : 'Fetched ') + new Date(state.at).toLocaleTimeString(isZh() ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit' })
          : (isZh() ? '数据来自账户缓存' : 'from account cache'),
        error ? (isZh() ? '刷新失败：' : 'Refresh failed: ') + error : '',
        isZh() ? '单击刷新 · 双击前往充值' : 'Click to refresh · double-click to top up',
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
      h('span', null, isZh() ? '余额' : 'Balance'),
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

        const notify = () => { for (const listener of listeners) listener(); };
        const reconcile = () => {
          const next = read(ctx, live);
          if (JSON.stringify(next) === JSON.stringify(current)) return;
          current = next;
          notify();
        };

        /** Ask the account service for a fresh balance; records why it failed. */
        const fetchBalance = async () => {
          if (fetching) return false;
          fetching = true;
          notify();
          try {
            const ui = ctx.get('accountUi');
            if (!ui || typeof ui.clientMetadata !== 'function') {
              throw new Error(isZh() ? 'accountUi 服务未就绪' : 'accountUi not ready');
            }
            const locale = ctx.locale && ctx.locale.getSnapshot ? ctx.locale.getSnapshot().active : 'zh_CN';
            const meta = ui.clientMetadata(locale);
            const account = ctx.get('remote.account');
            if (!account || typeof account.getBalance !== 'function') {
              throw new Error(isZh() ? 'remote.account 服务不可用' : 'remote.account unavailable');
            }
            const result = await account.getBalance(meta);
            if (!result || !result.ok) {
              throw new Error(isZh() ? '请求被拒绝（' + (result && result.error && (result.error.code || result.error.message) || 'unknown') + '）'
                : 'request rejected (' + (result && result.error && (result.error.code || result.error.message) || 'unknown') + ')');
            }
            const value = result.value;
            if (!value || value.status !== 'ready') {
              throw new Error(isZh() ? '余额状态非 ready（' + (value && value.status) + '）' : 'balance status ' + (value && value.status));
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

        ctx.effect(() => {
          const dispose = ctx.on('account-ui/change', () => {
            live = null;
            reconcile();
          });
          return () => {
            if (typeof dispose === 'function') dispose();
            else if (dispose && typeof dispose.dispose === 'function') dispose.dispose();
          };
        }, 'balance-chip: account changes');

        ctx.effect(() => {
          const timer = setInterval(reconcile, 60000);
          return () => clearInterval(timer);
        }, 'balance-chip: refresh timer');

        function Host() {
          const [, force] = React.useState(0);
          const timer = React.useRef(null);
          const retries = React.useRef([]);

          React.useEffect(() => {
            const listener = () => force((n) => n + 1);
            listeners.add(listener);
            reconcile();

            // The account plugin only pulls right after sign-in, so the cached
            // value can be arbitrarily old. Retry a few times: the service may
            // not be provided yet when the page mounts. Once a fetch lands, the
            // later attempts would be redundant requests, so they bail out.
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

          return h(BalanceChip, { state: current, busy: fetching, error: lastError, onActivate });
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
