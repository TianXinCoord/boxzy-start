# BOXZY Start

BOXZY 官网启动页静态前端。项目使用原生 HTML、JavaScript 和 Tailwind CSS，不需要单独的前端框架运行时。

## 环境要求

- Node.js 18+
- npm
- 邮件订阅后端服务

所有环境统一使用：

```text
https://gateway.boxzy.io
```

订阅接口会自动追加以下路径：

```text
/api/email-subscription/subscribe
```

## 安装依赖

在项目根目录执行：

```bash
npm install
```

## 本地运行

启动本地静态文件服务器：

```bash
npm run dev
```

`npm run dev` 只启动静态文件服务器，不会修改订阅接口配置。

启动后访问：

```text
http://127.0.0.1:4173
```

邮件订阅请求始终发送到：

```text
https://gateway.boxzy.io/api/email-subscription/subscribe
```

如果只修改了 `src/styles.css`，可以使用 Tailwind 监听模式：

```bash
npm run watch
```

监听模式只重新生成 CSS。

## 构建

### 构建 CSS

```bash
npm run build
```

只有修改 `src/styles.css` 时才需要执行构建。接口配置固定在 `signup-config.js` 中，不需要通过环境变量注入。

## 自定义开发端口

静态服务器默认使用 `4173` 端口，可以通过 `PORT` 修改：

```bash
PORT=4174 npm run dev
```

## Meta Pixel（Facebook Pixel）与 Start → App 转化归因配置

代码层已接入完整的 Meta Pixel (`fbq`) 与广告归因透传（`fbclid`、`utm_*`、`platform`、`inviteCode`/`ref`）。在 Meta 后台申请完成后，只需填写以下 **3 处配置**即可上线生效（未填写时默认静默关闭，不影响页面与 PostHog）：

### 1. 必填：填写 Meta Pixel ID（`meta-pixel-config.js`）

打开 `meta-pixel-config.js`，将 Meta Events Manager（事件管理工具）中 Web Dataset 的 **15~16 位纯数字 Pixel ID** 填入 `pixelId`：

```js
window.BOXZY_META_PIXEL = {
  pixelId: '123456789012345', // ← 替换为你的正式 Meta Pixel ID
  enableOnLocalhost: false    // 本地 127.0.0.1 调试验证时可临时改为 true
};
```

> 同时记得在 Meta Business Suite → Data Sources → Datasets 中把该 Pixel 授权绑定到对应的广告账户（Ad Account）。

### 2. 推荐：填写 Meta 域名验证标签（`index.html`）

在 Meta Business Suite → Brand Safety → Domains 添加落地页域名后，如果选用 HTML `<meta>` 方式验证，打开 `index.html` `<head>` 中预留的注释行，取消注释并填入 Meta 提供的验证码：

```html
<meta name="facebook-domain-verification" content="替换为你的域名验证码">
```

（如果已在 DNS 配置 TXT 记录，可忽略此步骤。）

### 3. 选填：商店归因参数（`download-config.js`）

打开 `download-config.js`：

```js
window.BOXZY_DOWNLOAD = {
  appStoreUrl: 'itms-apps://apps.apple.com/app/id6832208034',
  // 选填：Apple App Store Connect Campaign Provider Token（填写后自动拼接 ?pt=...&ct=<utm_campaign>&mt=8）
  appleProviderToken: '',
  // 选填：Android 上线后填写 Google Play 地址（自动拼接 &referrer= 透传 fbclid / utm_* / inviteCode 给 App）
  playStoreUrl: ''
};
```

### 已自动上报的 Meta Pixel 事件与 Start → App 链路

| 触发动作 | Meta Pixel 事件 (`fbq`) | 说明 |
| :--- | :--- | :--- |
| 页面打开 | `PageView` | 加载 `fbevents.js` 后自动触发 |
| 浏览 `#prizes` / `#boxes` 区块 | `ViewContent` | 带 `content_name` 与 `utm_*` 上下文 |
| 点击 App Store / Play Store 下载按钮 | `Lead` + `AppStoreDownloadClick` | **跳转前预留 180ms 确保 `fbq` 请求发出**；Android 自动拼接 `referrer`，iOS 邀请链接同步复制 `BOXZY-INVITE-CODE:<CODE>` |
| 提交邮箱预约（成功） | `Lead` + `CompleteRegistration` | 仅首次成功提交触发，重复提交不重复计费 |
| 点击 Whatnot / 社媒链接 | `SocialLinkClick` | 自定义事件 |

### 上线前验收步骤

1. 在 Chrome 安装 **Meta Pixel Helper** 插件，访问带模拟参数的链接（如 `?fbclid=test123&utm_source=facebook&utm_campaign=launch_test`）。
2. 确认 `PageView`、`ViewContent`（滚动到盲盒区）、点击下载后的 `Lead` 与 `AppStoreDownloadClick` 均为绿勾。
3. 打开 **Meta Events Manager → Test Events**，输入落地页 URL 验证实时入库。
4. 如需打通 App 内注册与充值（ROAS 归因），同步按 `boxzy-app/README.md` 填入 `EXPO_PUBLIC_META_APP_ID` 与 `EXPO_PUBLIC_META_CLIENT_TOKEN`。

## 项目结构

```text
index.html              页面结构（含 Meta 域名验证占位注释）
meta-pixel-config.js    Meta Pixel ID 配置（申请完成后在此填写）
meta-pixel.js           Meta Pixel (fbq) 初始化与上报封装
trace.js                PostHog + Meta Pixel 统一埋点与 fbclid/utm 归因捕获
download-config.js      App Store / Play Store 及归因 Token 配置
download.js             下载按钮跳转（含 fbq 发出等待与跨端归因透传）
signup.js               邮件订阅交互
signup-config.js        订阅接口配置
scripts/dev-server.cjs  本地静态文件服务器
src/styles.css          Tailwind CSS 源文件
style.css               构建后的 CSS
assets/                 图片、字体和社交媒体资源
emails/                 邮件模板和邮件集成说明
```
