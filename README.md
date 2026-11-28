# dsh-balance-chip

在 DeepSeek Harness 的输入框状态栏里常驻显示账户余额，点击直接打开充值页。

一个纯客户端插件：不新增 Host 服务、不接触凭据，只读取官方账户插件已经维护的内存快照。

## 效果

状态栏里多出一段和原生状态项同样式的文字：

```
31 轮 239 步 · 175 tok/s   69.2M tok · 缓存命中 96%   余额 ¥12.47   ◐ 46%
```

- **单击**刷新余额（直接向账户接口拉一次最新值）
- **双击**打开充值页
- 悬停显示完整信息（余额 / 赠送余额 / 上次拉取时间 / 操作提示）
- 刷新中金额会变淡并出现 `↻`
- 金额固定两位小数，数字等宽不跳动
- 未登录时显示灰色「未登录」，不可点击
- 深浅色主题自动适配（全部使用 `--dsw-alias-*` 主题令牌）

## 工作原理

```js
ctx.get('accountUi').getSnapshot()   // → { view, details: { balance } }
```

`accountUi` 由内置的 `@deepseek-ai/dsh-client-ui-settings-account` 提供。插件只读取它已经拉好的余额数据，并监听 `account-ui/change` 事件更新界面，另外每 60 秒兜底轮询一次。

这样做的原因：

- 复用官方插件的刷新节奏，不额外增加账户接口请求
- 完全不触碰 token、cookie 或凭据文件
- 官方账户插件未加载时自动降级（不渲染），不会报错

## 安装

要求 DSH 0.2.x（桌面端或 `dsh web`）。

```bash
# npm（推荐）
dsh plugin --profile web add @hanfei799/dsh-balance-chip

# 从 GitHub 安装（需要本机有 git）
dsh plugin --profile web add github:Hanfei799/dsh-balance-chip

# 或使用本地 tarball
dsh plugin --profile desktop add /absolute/path/hanfei799-dsh-balance-chip-1.2.0.tgz
```

`<profile>` 换成你实际使用的 profile。桌面端的 `desktop` profile 由 Electron 独占，请在应用内插件管理器里安装。

安装后**刷新页面**（客户端 bundle 需要重新加载），或重启 DSH。

## 自定义

改 `client.js` 后重新打包安装：

| 想改什么 | 位置 |
| --- | --- |
| 显示位置 | `apply()` 里 `order` 的值，或换 slot（如 `conversation.session.header.corner`） |
| 刷新间隔 | `setInterval(publish, 60000)` |
| 小数位 | `money()` 里的 `maximumFractionDigits` |
| 去掉「余额」二字 | `BalanceChip` 里第一个 `span` |
| 不显示赠送余额 | 删掉 `bonus` 那段 |

## 配置

在 profile 的 `cordis.patch.yml` 里给这一行加 `config`，然后重启 DSH：

```yaml
- id: balance-chip
  name: '@hanfei799/dsh-balance-chip'
  config:
    refreshMinutes: 5      # 1–240，拉到的余额保持“权威”的时长
    clickAction: refresh   # refresh | topup
    showBonus: true        # 是否显示赠送余额
```

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `refreshMinutes` | `5` | 超过这个时长就重新拉一次，避免显示旧数字 |
| `clickAction` | `refresh` | `refresh`：单击刷新、双击充值；`topup`：单击直接跳充值 |
| `showBonus` | `true` | 关闭后不显示赠送余额那一行 |

**为什么需要宿主半身**：浏览器插件读不到自己 bundle 行的 `config`。所以 `index.js` 注册了一个只读路由 `/api/balance-chip/config` 把解析后的配置发出去，`client.js` 启动时取一次。取不到就用上面的默认值。

该接口只暴露这三个展示偏好，不含账号数据或凭据；但它携带自己的访问闸门——插件路由绕过内核 `/api` 的准入检查，所以这里单独校验：

- 对端地址必须是回环（`127.0.0.0/8`、`::1`、`::ffff:127.0.0.1`），否则 `403`
- `Host` 头必须是 `localhost`、`[::1]` 或回环地址，否则 `403`（挡住把域名解析到 `127.0.0.1` 的 DNS rebinding 页面）
- 只接受 `GET`/`HEAD`，其余方法回 `405`

## 卸载

```bash
dsh plugin --profile <profile> remove @hanfei799/dsh-balance-chip
```

插件不写任何数据文件，卸载后不留残留。

## License

MIT
