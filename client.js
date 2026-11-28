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

    /** Fallback when the snapshot carries no platform link. */
    const TOP_UP_FALLBACK = 'https://platform.deepseek.com/top_up';

    /**
     * Read the balance the built-in account plugin already keeps in memory.
     * `accountUi` is provided by @deepseek-ai/dsh-client-ui-settings-account:
     * { getSnapshot(): { view, details } }. Reading it (instead of calling the
     * account remote ourselves) reuses its refresh cadence and never touches
     * credentials.
     */
    function read(ctx) {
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
      const balance = details && details.balance;
      if (!balance) return { kind: 'loading' };
      if (balance.status !== 'ready') return { kind: 'unavailable' };

      const wallet = (w) => ({
        amount: String(w.balance),
        currency: w.currency === 'CNY' ? 'CNY' : (w.currency || 'CNY'),
      });
      const main = (balance.value || []).map(wallet);
      const bonus = (balance.bonusWallets || [])
        .filter((w) => Number(w.balance) > 0)
        .map(wallet);
      const links = (view && view.links) || {};
      const topUpUrl = typeof links.topUpUrl === 'string' && links.topUpUrl.length > 0
        ? links.topUpUrl
        : null;
      return { kind: 'ready', main, bonus, topUpUrl };
    }

    /**
     * Money with at most two decimals. The account API returns raw decimal
     * strings (e.g. "12.4740995600000000"), so rounding here is what keeps the
     * status bar readable.
     */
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
      // Matches the surrounding composer status items: plain text, no chrome.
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
      amount: {
        color: 'var(--dsw-alias-label-secondary)',
        fontVariantNumeric: 'tabular-nums',
      },
      amountHover: {
        color: 'var(--dsw-alias-label-primary)',
        textDecoration: 'underline',
        textUnderlineOffset: 2,
      },
      bonus: {
        color: 'var(--dsw-alias-label-tertiary)',
        fontVariantNumeric: 'tabular-nums',
      },
      inert: { cursor: 'default' },
    };

    function BalanceChip(props) {
      const state = props.state;
      const [hover, setHover] = React.useState(false);

      if (state.kind === 'idle') return null;

      if (state.kind === 'signed-out') {
        return h('span', { style: Object.assign({}, styles.root, styles.inert) },
          h('span', null, isZh() ? '未登录' : 'Signed out'));
      }

      if (state.kind === 'loading' || state.kind === 'unavailable') {
        return h('span', { style: Object.assign({}, styles.root, styles.inert) },
          h('span', null, isZh() ? '余额' : 'Balance'),
          h('span', { style: styles.amount }, '\u2014'));
      }

      const main = state.main.map((w) => money(w.amount, w.currency)).join(' \u00b7 ');
      const bonus = state.bonus.map((w) => money(w.amount, w.currency)).join(' \u00b7 ');
      const url = state.topUpUrl || TOP_UP_FALLBACK;
      const title = [
        (isZh() ? '账户余额：' : 'Balance: ') + (main || '\u2014'),
        bonus ? (isZh() ? '赠送余额：' : 'Bonus: ') + bonus : '',
        isZh() ? '点击前往充值' : 'Click to top up',
      ].filter(Boolean).join('\n');

      const open = () => {
        try {
          window.open(url, '_blank', 'noopener,noreferrer');
        } catch (error) {
          /* popup blocked or no handler: leave the chip inert */
        }
      };

      return h('button', {
        type: 'button',
        style: hover ? Object.assign({}, styles.root, styles.hover) : styles.root,
        title,
        onClick: open,
        onMouseEnter: () => setHover(true),
        onMouseLeave: () => setHover(false),
        onFocus: () => setHover(true),
        onBlur: () => setHover(false),
      },
      h('span', null, isZh() ? '余额' : 'Balance'),
      h('span', { style: hover ? Object.assign({}, styles.amount, styles.amountHover) : styles.amount }, main || '\u2014'),
      bonus ? h('span', { style: styles.bonus }, '+ ' + bonus) : null);
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const listeners = new Set();
        let current = read(ctx);
        const publish = () => {
          const next = read(ctx);
          if (JSON.stringify(next) === JSON.stringify(current)) return;
          current = next;
          for (const listener of listeners) listener();
        };

        ctx.effect(() => {
          const dispose = ctx.on('account-ui/change', publish);
          return () => {
            if (typeof dispose === 'function') dispose();
            else if (dispose && typeof dispose.dispose === 'function') dispose.dispose();
          };
        }, 'balance-chip: account changes');

        ctx.effect(() => {
          const timer = setInterval(publish, 60000);
          return () => clearInterval(timer);
        }, 'balance-chip: refresh timer');

        function Host() {
          const [, force] = React.useState(0);
          React.useEffect(() => {
            const listener = () => force((n) => n + 1);
            listeners.add(listener);
            publish();
            return () => { listeners.delete(listener); };
          }, []);
          return h(BalanceChip, { state: current });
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
